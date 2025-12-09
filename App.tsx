import React, { useState, useRef, useCallback, useEffect } from 'react';
import CameraView, { CameraHandle } from './components/CameraView';
import { useTextToSpeech } from './hooks/useTextToSpeech';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import { analyzeScene } from './services/geminiService';
import { THEME } from './constants';
import { AppStatus, ParsedResponse } from './types';

const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [parsedResponse, setParsedResponse] = useState<ParsedResponse | null>(null);
  
  const cameraRef = useRef<CameraHandle>(null);
  const { speak, cancel: cancelSpeech, isSpeaking } = useTextToSpeech();
  
  const { 
    isListening, 
    transcript, 
    startListening, 
    stopListening, 
    supported: micSupported,
    resetTranscript 
  } = useSpeechRecognition();

  // Parse Gemini response into Scene and Hazards
  const parseResponse = (text: string): ParsedResponse => {
    const sceneMatch = text.match(/SCENE:\s*([\s\S]*?)(?=HAZARDS:|$)/i);
    const hazardMatch = text.match(/HAZARDS:\s*([\s\S]*?)$/i);

    const sceneText = sceneMatch ? sceneMatch[1].trim() : text;
    // If we can't parse hazards, assume clear to avoid false alarms, or parse whole text if format missing
    let hazardText = hazardMatch ? hazardMatch[1].trim() : "Clear";
    
    // Cleanup if model output "Clear" or "None"
    if (hazardText.toLowerCase().includes("clear") && hazardText.length < 10) {
       hazardText = ""; // Empty string means no hazard to display/read
    }

    return { scene: sceneText, hazards: hazardText };
  };

  const handleAnalysis = useCallback(async (promptText?: string) => {
    if (status === AppStatus.ANALYZING) return;
    if (!cameraRef.current) return;

    cancelSpeech();
    setStatus(AppStatus.ANALYZING);
    speak(promptText ? "Checking that..." : "Scanning scene...");

    try {
      const base64Image = cameraRef.current.captureFrame();
      if (!base64Image) throw new Error("Failed to capture image");

      const rawText = await analyzeScene(base64Image, promptText);
      const result = parseResponse(rawText);
      
      setParsedResponse(result);
      setStatus(AppStatus.SPEAKING);

      // Construct speech string: Hazards first for safety!
      let speechText = "";
      if (result.hazards) {
        speechText += `Warning. ${result.hazards}. `;
      }
      speechText += result.scene;
      
      speak(speechText);

    } catch (error) {
      console.error(error);
      const errorMsg = "Error analyzing scene.";
      setStatus(AppStatus.ERROR);
      speak(errorMsg);
    } finally {
      // Clear transcript after use so it doesn't persist to next click
      resetTranscript();
    }
  }, [status, speak, cancelSpeech, resetTranscript]);

  // Handle Describe Button Click
  const handleDescribeClick = () => {
    if (status === AppStatus.SPEAKING) {
      cancelSpeech();
      setStatus(AppStatus.IDLE);
      return;
    }
    // If we have a transcript sitting there (unlikely with auto-send, but robust), use it
    handleAnalysis(transcript || undefined);
  };

  // Effects for Voice Interaction
  useEffect(() => {
    if (isListening) {
      setStatus(AppStatus.RECORDING);
    } else if (status === AppStatus.RECORDING) {
      // Transitioning from RECORDING to IDLE/ANALYZING
      if (transcript && transcript.trim().length > 0) {
         // Auto-submit logic: "Zero-UI Friction"
         handleAnalysis(transcript);
      } else {
         setStatus(AppStatus.IDLE);
      }
    }
  }, [isListening, transcript, status, handleAnalysis]);

  // Determine Main Button Text
  let mainButtonText = "DESCRIBE SCENE";
  if (status === AppStatus.ANALYZING) mainButtonText = "ANALYZING...";
  if (status === AppStatus.SPEAKING) mainButtonText = "STOP SPEAKING";
  // Visual feedback if recording, though overlay handles most of it
  if (status === AppStatus.RECORDING) mainButtonText = "LISTENING...";

  return (
    <div className={`flex flex-col h-full ${THEME.bg} text-white`}>
      {/* Top 2/3: Camera Feed */}
      <div className="flex-grow relative basis-2/3">
        <CameraView ref={cameraRef} />
        
        {/* Overlay: Text Output (Split View) */}
        {parsedResponse && status !== AppStatus.ANALYZING && status !== AppStatus.RECORDING && (
           <div className="absolute inset-x-0 bottom-0 max-h-[70%] overflow-y-auto pointer-events-none flex flex-col justify-end p-2 gap-2">
             
             {/* Scene Description Box (Yellow) */}
             <div className={`${THEME.bg} ${THEME.border} ${THEME.borderThick} p-4 opacity-90`}>
               <h3 className={`${THEME.text} text-sm font-black uppercase tracking-widest mb-1`}>SCENE</h3>
               <p className={`${THEME.text} text-xl font-bold leading-relaxed`}>
                 {parsedResponse.scene}
               </p>
             </div>

             {/* Hazard Box (Orange/Red) - Only show if hazard exists */}
             {parsedResponse.hazards && (
               <div className={`${THEME.hazardBg} ${THEME.hazardBorder} ${THEME.borderThick} p-4 opacity-95`}>
                 <h3 className={`${THEME.hazardText} text-sm font-black uppercase tracking-widest mb-1`}>HAZARD ALERT</h3>
                 <p className={`${THEME.hazardText} text-2xl font-black leading-tight uppercase`}>
                   {parsedResponse.hazards}
                 </p>
               </div>
             )}
           </div>
        )}

        {/* Recording Feedback Overlay */}
        {isListening && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-20">
                <div className="text-center">
                    <div className="w-20 h-20 bg-red-600 rounded-full animate-pulse mx-auto mb-4"></div>
                    <p className="text-white text-2xl font-bold">Listening...</p>
                    {transcript && <p className="text-[#DFFF00] text-xl mt-2 max-w-xs mx-auto">"{transcript}"</p>}
                </div>
            </div>
        )}
      </div>

      {/* Bottom 1/3: Interaction Area */}
      <div className="basis-1/3 flex border-t-8 border-[#DFFF00]">
        
        {/* Voice Input Button (Left 25%) */}
        {micSupported && (
          <button
            onMouseDown={startListening}
            onMouseUp={stopListening}
            onTouchStart={startListening}
            onTouchEnd={stopListening}
            className={`
              basis-1/4
              ${THEME.bg}
              border-r-4 ${THEME.border}
              flex flex-col items-center justify-center
              active:bg-gray-800
              transition-colors
              outline-none
            `}
            aria-label="Hold to speak"
          >
            {/* Simple Mic Icon */}
            <svg xmlns="http://www.w3.org/2000/svg" className={`h-12 w-12 ${THEME.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            <span className={`${THEME.text} text-xs font-bold mt-2`}>HOLD</span>
          </button>
        )}

        {/* Main Action Button (Right 75%) */}
        <button
          onClick={handleDescribeClick}
          disabled={status === AppStatus.ANALYZING}
          className={`
            flex-grow
            ${THEME.text} 
            ${THEME.bg}
            text-4xl font-black tracking-wider uppercase
            flex items-center justify-center text-center p-4
            ${THEME.buttonActive}
            disabled:opacity-50 disabled:cursor-not-allowed
            outline-none
          `}
          aria-label={mainButtonText}
        >
           {mainButtonText}
        </button>
      </div>
    </div>
  );
};

export default App;