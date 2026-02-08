export enum AspectRatio {
  LANDSCAPE = '16:9',
  PORTRAIT = '9:16',
  SQUARE = '1:1',
  WIDE_21_9 = '21:9',
  STANDARD_4_3 = '4:3',
  PORTRAIT_3_4 = '3:4',
  PHOTO_3_2 = '3:2',
  PORTRAIT_2_3 = '2:3'
}

export enum Resolution {
  HD_720P = '720p',
  FHD_1080P = '1080p'
}

export enum ImageSize {
  S_1K = '1K',
  M_2K = '2K',
  L_4K = '4K'
}

export enum VoiceName {
  Kore = 'Kore',
  Puck = 'Puck',
  Charon = 'Charon',
  Fenrir = 'Fenrir',
  Zephyr = 'Zephyr'
}

export enum VideoStyle {
  Cinematic = 'Cinematic',
  Anime = 'Anime',
  Cyberpunk = 'Cyberpunk',
  Fantasy = 'Fantasy',
  Claymation = 'Claymation',
  Vintage = 'Vintage Film',
  Pixar = '3D Animation',
  Realistic = 'Photorealistic'
}

export enum CameraMovement {
  None = 'None',
  PanRight = 'Pan Right',
  PanLeft = 'Pan Left',
  TiltUp = 'Tilt Up',
  TiltDown = 'Tilt Down',
  ZoomIn = 'Zoom In',
  ZoomOut = 'Zoom Out',
  Orbit = 'Orbit',
  Dolly = 'Dolly Shot'
}

export interface VideoConfig {
  prompt: string;
  negativePrompt?: string;
  aspectRatio: AspectRatio;
  resolution: Resolution;
  durationSeconds?: number;
  seed?: number;
  image?: string; // Base64
  style?: VideoStyle;
  camera?: CameraMovement;
}

export interface ImageConfig {
    prompt: string;
    aspectRatio: AspectRatio;
    size: ImageSize;
    image?: string; // For editing
}

export interface GeneratedAsset {
  id: string;
  uri: string; // Video URI or Audio Base64 or Image Base64
  prompt: string;
  createdAt: number;
  type: 'video' | 'audio' | 'image';
  subtype?: 'generated' | 'edited' | 'extended' | 'character' | 'music' | 'sfx' | 'mimic' | 'chat_image';
  config?: VideoConfig | ImageConfig;
  veoAsset?: any; // Raw asset for editing/extending
  audioUri?: string; // Attached audio
}

export interface StoryboardScene {
  id: number;
  description: string;
  camera: string;
  duration: string;
}

export interface ProjectAsset {
  id: string;
  type: 'image' | 'video' | 'audio';
  data: string; // Base64 or URI
  name: string;
}

export interface ApiKeyContextType {
  apiKey: string | null;
  setApiKey: (key: string) => void;
  hasKey: boolean;
}

export interface ChatMessage {
    id: string;
    role: 'user' | 'model';
    text: string;
    timestamp: number;
    groundingMetadata?: any;
    image?: string;
}

export type ChatTool = 'search' | 'maps' | 'thinking' | 'none';