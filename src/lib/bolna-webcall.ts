class Queue {
  private items: unknown[] = [];

  enqueue(item: unknown) {
    this.items.push(item);
  }

  dequeue(): unknown | null {
    if (this.isEmpty()) return null;
    return this.items.shift();
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  clear() {
    this.items = [];
  }
}

interface BolnaWebCallConfig {
  agentId: string;
  accessToken: string;
  websocketHost: string;
  contextData?: Record<string, string>;
  audioChunkSize?: number;
  queueProcessingInterval?: number;
  onCallStateChange?: (isActive: boolean) => void;
  onFirstAudioPacket?: () => void;
  onError?: (type: string, error: unknown) => void;
  onMediaPermissionGranted?: () => void;
}

interface WSMessage {
  type: string;
  data?: string;
}

export class BolnaWebCalling {
  private agentId: string;
  private accessToken: string;
  private websocketHost: string;
  private contextData: Record<string, string>;
  private audioChunkSize: number;
  private queueProcessingInterval: number;

  private isWebCallOngoing = false;
  private isFirstAudioPacketReceived = false;
  private websocket: WebSocket | null = null;
  private outputAudioBufferSourceNode: AudioBufferSourceNode | null = null;
  private isAcknowledgementReceived = false;
  private audioOutputContext: AudioContext;

  private CHUNK: number;
  private INPUT_RATE = 16000;
  private OUTPUT_RATE = 24000;
  private CHANNELS = 1;
  private outputAudioQueue = new Queue();

  private onCallStateChange: (isActive: boolean) => void;
  private onFirstAudioPacket: () => void;
  private onError: (type: string, error: unknown) => void;
  private onMediaPermissionGranted: () => void;

  constructor(config: BolnaWebCallConfig) {
    this.agentId = config.agentId;
    this.accessToken = config.accessToken;
    this.websocketHost = config.websocketHost;
    this.contextData = config.contextData || {};
    this.audioChunkSize = config.audioChunkSize || 4096;
    this.queueProcessingInterval = config.queueProcessingInterval || 100;

    this.CHUNK = this.audioChunkSize;
    this.audioOutputContext = new window.AudioContext();

    this.onCallStateChange = config.onCallStateChange || function () { };
    this.onFirstAudioPacket = config.onFirstAudioPacket || function () { };
    this.onError = config.onError || function () { };
    this.onMediaPermissionGranted =
      config.onMediaPermissionGranted || function () { };
  }

  private decodeAndPlayAudio(base64Packet: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        let arrayBuffer = this.base64ToArrayBuffer(base64Packet);
        if (arrayBuffer.byteLength % 2 !== 0) {
          arrayBuffer = arrayBuffer.slice(0, arrayBuffer.byteLength - 1);
        }
        if (arrayBuffer.byteLength === 0) {
          resolve();
          return;
        }
        const int16Array = new Int16Array(arrayBuffer);
        const float32Array = new Float32Array(int16Array.length);

        for (let i = 0; i < int16Array.length; i++) {
          float32Array[i] = int16Array[i] / 32768;
        }

        const audioBuffer = this.audioOutputContext.createBuffer(
          1,
          float32Array.length,
          this.OUTPUT_RATE
        );
        audioBuffer.getChannelData(0).set(float32Array);

        const source = this.audioOutputContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.audioOutputContext.destination);

        source.onended = () => {
          resolve();
        };
        source.start();

        this.outputAudioBufferSourceNode = source;
      } catch (error) {
        console.error("Error decoding audio data", error);
        reject(error);
      }
    });
  }

  private async processQueueMessages(): Promise<void> {
    while (true) {
      if (!this.outputAudioQueue.isEmpty()) {
        const wsData = this.outputAudioQueue.dequeue() as WSMessage | null;
        if (wsData == null) {
          continue;
        }

        if (wsData.type === "audio") {
          if (!this.isFirstAudioPacketReceived) {
            this.isFirstAudioPacketReceived = true;
            this.onFirstAudioPacket();
          }

          try {
            await this.decodeAndPlayAudio(wsData.data!);
          } catch (error) {
            console.error("Error decoding and playing audio:", error);
          }
        } else if (wsData.type === "mark") {
          this.websocket?.send(JSON.stringify(wsData));
        }
      } else if (
        this.websocket &&
        this.websocket.readyState !== WebSocket.OPEN
      ) {
        break;
      }
      await this.sleep(this.queueProcessingInterval);
    }
  }

  private clearSpeakerPlayback() {
    this.outputAudioQueue.clear();
    if (this.outputAudioBufferSourceNode) {
      this.outputAudioBufferSourceNode.stop();
      this.outputAudioBufferSourceNode = null;
    }
  }

  private sendInitPacket() {
    const filteredUserData: Record<string, string> = {};
    if (this.contextData) {
      for (const key in this.contextData) {
        if (this.contextData[key] !== "") {
          filteredUserData[key] = this.contextData[key];
        }
      }
    }

    const initPacket = {
      type: "init",
      meta_data: {
        context_data: filteredUserData,
      },
    };

    this.websocket?.send(JSON.stringify(initPacket));
  }

  private handleWebsocketMessage(wsData: WSMessage) {
    if (!this.isAcknowledgementReceived && wsData.type !== "ack") {
      return;
    }

    if (wsData.type === "audio" || wsData.type === "mark") {
      this.outputAudioQueue.enqueue(wsData);
    } else if (wsData.type === "clear") {
      this.clearSpeakerPlayback();
    } else if (wsData.type === "ack") {
      this.isAcknowledgementReceived = true;
    }
  }

  initiateWebCall() {
    if (this.isWebCallOngoing) {
      return;
    }

    this.isWebCallOngoing = true;
    this.onCallStateChange(true);

    const url = `${this.websocketHost}/web-call/v1/${this.agentId}?auth_token=${this.accessToken}&user_agent=web-call&enforce_streaming=true`;

    const performWebsocketCloseEvents = (
      stream?: MediaStream,
      processor?: ScriptProcessorNode
    ) => {
      this.clearSpeakerPlayback();
      this.isWebCallOngoing = false;
      this.isFirstAudioPacketReceived = false;
      this.isAcknowledgementReceived = false;

      if (processor) {
        processor.disconnect();
      }

      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }

      this.onCallStateChange(false);
    };

    const constraints = {
      audio: {
        sampleRate: this.INPUT_RATE,
        channelCount: this.CHANNELS,
      },
      video: false,
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((stream) => {
        this.onMediaPermissionGranted();

        const ws = new WebSocket(url);
        let processor: ScriptProcessorNode;

        ws.onopen = () => {
          this.processQueueMessages();
          this.sendInitPacket();
        };

        ws.onclose = () => {
          performWebsocketCloseEvents(stream, processor);
        };

        ws.onmessage = (event) => {
          const data = JSON.parse(event.data);
          this.handleWebsocketMessage(data);
        };

        ws.onerror = (error) => {
          console.error("Web call websocket error:", error);
          this.onError("websocket_error", error);
          performWebsocketCloseEvents(stream, processor);
        };

        this.websocket = ws;

        const audioContext = new window.AudioContext({
          sampleRate: this.INPUT_RATE,
        });

        const source = audioContext.createMediaStreamSource(stream);
        const context = source.context;
        processor = audioContext.createScriptProcessor(
          this.CHUNK,
          this.CHANNELS,
          this.CHANNELS
        );

        processor.onaudioprocess = (audioProcessingEvent) => {
          const inputBuffer = audioProcessingEvent.inputBuffer;
          const inputData = inputBuffer.getChannelData(0);
          const int16Data = this.floatTo16BitPCM(inputData);
          const base64Data = this.arrayBufferToBase64(int16Data.buffer as ArrayBuffer);

          if (
            ws.readyState === WebSocket.OPEN &&
            this.isAcknowledgementReceived
          ) {
            ws.send(JSON.stringify({ type: "audio", data: base64Data }));
          }
        };

        source.connect(processor);
        processor.connect(context.destination);
      })
      .catch((error) => {
        console.error("Error accessing microphone:", error);
        this.onError("microphone_access_error", error);
        this.isWebCallOngoing = false;
        this.onCallStateChange(false);
      });
  }

  endWebCall() {
    this.isWebCallOngoing = false;
    this.onCallStateChange(false);
    this.isFirstAudioPacketReceived = false;
    this.isAcknowledgementReceived = false;

    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
  }

  isCallActive(): boolean {
    return this.isWebCallOngoing;
  }

  isConnected(): boolean {
    return this.isFirstAudioPacketReceived;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }

  private floatTo16BitPCM(floatBuffer: Float32Array): Int16Array {
    const len = floatBuffer.length;
    const result = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      const s = Math.max(-1, Math.min(1, floatBuffer[i]));
      result[i] = s < 0 ? s * 32768 : s * 32767;
    }
    return result;
  }
}
