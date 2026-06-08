export interface FileAttachment {
  type: 'image' | 'text';
  dataUrl?: string; // base64 for image
  text?: string;    // text content for text files
  name: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: FileAttachment[];
}

export interface ModelOption {
  id: string;
  name: string;
  provider: string;
}

export const FREE_MODELS: ModelOption[] = [
  { id: 'google/gemma-4-31b-it:free', name: 'Gemma 4 31B', provider: 'Google' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: 'Nemotron 3 Ultra', provider: 'NVIDIA' },
];
