export enum AppStatus {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  ANALYZING = 'ANALYZING',
  SPEAKING = 'SPEAKING',
  ERROR = 'ERROR'
}

export interface AnalysisResult {
  text: string;
  timestamp: number;
}

export interface ParsedResponse {
  scene: string;
  hazards: string;
}