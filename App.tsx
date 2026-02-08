import React, { useState, useEffect, useRef } from 'react';
import { 
  SparklesIcon, 
  VideoIcon, 
  FilmIcon, 
  WandIcon, 
  ImagePlusIcon, 
  LoaderIcon,
  UserIcon,
  MicIcon,
  LayersIcon,
  ExpandIcon,
  SettingsIcon,
  EditIcon,
  MusicIcon,
  ArrowUpRightIcon,
  ActivityIcon,
  RepeatIcon,
  ChatIcon,
  BrainIcon,
  GlobeIcon,
  MapIcon,
  ImageIcon,
  WaveformIcon,
  BoltIcon,
  DocumentScannerIcon
} from './components/Icons';
import { ApiKeyModal } from './components/ApiKeyModal';
import { VideoPlayer } from './components/VideoPlayer';
import { GeminiService, blobToBase64 } from './services/geminiService';
import { 
    GeneratedAsset, 
    AspectRatio, 
    Resolution, 
    VideoConfig, 
    VoiceName, 
    VideoStyle, 
    CameraMovement, 
    StoryboardScene, 
    ProjectAsset, 
    ImageSize, 
    ImageConfig,
    ChatMessage,
    ChatTool
} from './types';

// Constants
const SAMPLE_PROMPTS = [
  "A futuristic cyberpunk city with neon lights reflecting in rain puddles",
  "A cute fluffy astronaut cat exploring a crystal cave on Mars",
  "Drone shot flying over a majestic waterfall in Iceland",
  "Slow motion close up of coffee beans falling into a grinder"
];

const EDIT_PROMPTS = [
  "Change the time of day to sunset",
  "Make it snowing heavily",
  "Turn the style into a charcoal drawing",
  "Add a futuristic flying car in the background"
];

// Audio Context Helpers for Live
const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
let nextStartTime = 0;

function decode(base64: string) {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}

function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

const App = () => {
  // --- State ---
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'video' | 'image' | 'chat' | 'analysis' | 'gallery' | 'mimic'>('video');
  
  // Data State
  const [assets, setAssets] = useState<GeneratedAsset[]>([]);
  const [projectRefs, setProjectRefs] = useState<ProjectAsset[]>([]);
  
  // --- VIDEO STUDIO STATE ---
  const [prompt, setPrompt] = useState('');
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedAspectRatio, setSelectedAspectRatio] = useState<AspectRatio>(AspectRatio.LANDSCAPE);
  const [selectedResolution, setSelectedResolution] = useState<Resolution>(Resolution.HD_720P);
  const [selectedStyle, setSelectedStyle] = useState<VideoStyle | ''>('');
  const [selectedCamera, setSelectedCamera] = useState<CameraMovement | ''>('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null); // Base64
  const [editModeVideo, setEditModeVideo] = useState<GeneratedAsset | null>(null); 
  const [creationMode, setCreationMode] = useState<'generate' | 'edit' | 'extend'>('generate');

  // --- IMAGE STUDIO STATE ---
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageSize, setImageSize] = useState<ImageSize>(ImageSize.S_1K);
  const [imageAspectRatio, setImageAspectRatio] = useState<AspectRatio>(AspectRatio.SQUARE);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [editImageMode, setEditImageMode] = useState(false);
  const [imageToEdit, setImageToEdit] = useState<string | null>(null);

  // --- MIMIC MOTION STATE ---
  const [mimicVideo, setMimicVideo] = useState<{data: string, mimeType: string} | null>(null);
  const [mimicCharacter, setMimicCharacter] = useState<string | null>(null);
  const [mimicCharacterPrompt, setMimicCharacterPrompt] = useState('');
  const [mimicMotionPrompt, setMimicMotionPrompt] = useState('');
  const [isMimicAnalyzing, setIsMimicAnalyzing] = useState(false);
  const [isMimicGenerating, setIsMimicGenerating] = useState(false);

  // --- CHAT & LIVE STATE ---
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatTool, setChatTool] = useState<ChatTool>('none');
  const [isChatFast, setIsChatFast] = useState(false);
  const [isChatThinking, setIsChatThinking] = useState(false); // Processing state
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveStatus, setLiveStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const sessionRef = useRef<any>(null);

  // --- ANALYSIS STATE ---
  const [analysisFile, setAnalysisFile] = useState<{data: string, mimeType: string} | null>(null);
  const [analysisPrompt, setAnalysisPrompt] = useState('');
  const [analysisResult, setAnalysisResult] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Services
  const geminiService = apiKey ? new GeminiService(apiKey) : null;

  // --- Effects ---
  useEffect(() => {
    if (process.env.API_KEY && !apiKey) {
      setApiKey(process.env.API_KEY);
    }
  }, [apiKey]);

  // --- Handlers: Video Studio ---

  const handleEnhancePrompt = async () => {
    if (!geminiService || !prompt) return;
    setIsEnhancing(true);
    try {
      const enhanced = await geminiService.enhancePrompt(prompt, selectedStyle || undefined, selectedCamera || undefined);
      setPrompt(enhanced);
    } catch (e) {
      alert("Failed to enhance prompt.");
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await blobToBase64(file);
        setUploadedImage(base64);
        setProjectRefs(prev => [...prev, { id: Date.now().toString(), type: 'image', data: base64, name: file.name }]);
      } catch (err) { console.error(err); }
    }
  };

  const handleGenerateVideo = async () => {
    if (!geminiService || !prompt) return;
    setIsGenerating(true);
    const config: VideoConfig = {
      prompt: prompt + (selectedStyle ? `, ${selectedStyle} style` : ''),
      aspectRatio: selectedAspectRatio,
      resolution: selectedResolution,
      image: uploadedImage || undefined,
      style: selectedStyle || undefined,
      camera: selectedCamera || undefined
    };

    try {
      const [uri, veoAsset] = await geminiService.generateVideo(config, editModeVideo?.veoAsset, creationMode);
      const newAsset: GeneratedAsset = {
        id: Date.now().toString(),
        uri: uri,
        prompt: prompt,
        createdAt: Date.now(),
        type: 'video',
        subtype: creationMode === 'generate' ? 'generated' : creationMode === 'edit' ? 'edited' : 'extended',
        config,
        veoAsset: veoAsset
      };
      setAssets(prev => [newAsset, ...prev]);
      setActiveTab('gallery');
      setPrompt(''); 
      setCreationMode('generate');
      setEditModeVideo(null);
    } catch (e) {
      alert("Video generation failed.");
    } finally {
      setIsGenerating(false);
    }
  };

  const initEditVideo = (video: GeneratedAsset, mode: 'edit' | 'extend') => {
    setEditModeVideo(video);
    setCreationMode(mode);
    setPrompt(mode === 'extend' ? `Extend scene: ${video.prompt}` : `Edit: `);
    setActiveTab('video');
  };

  // --- Handlers: Image Studio ---
  const handleGenerateImage = async () => {
      if (!geminiService || !imagePrompt) return;
      setIsGeneratingImage(true);
      try {
          let base64 = '';
          if (editImageMode && imageToEdit) {
               base64 = await geminiService.editImage(imageToEdit, imagePrompt);
          } else {
               const config: ImageConfig = { prompt: imagePrompt, aspectRatio: imageAspectRatio, size: imageSize };
               base64 = await geminiService.generateImage(config);
          }
          
          const newAsset: GeneratedAsset = {
              id: Date.now().toString(),
              uri: base64,
              prompt: imagePrompt,
              createdAt: Date.now(),
              type: 'image',
              subtype: editImageMode ? 'edited' : 'generated'
          };
          setAssets(prev => [newAsset, ...prev]);
          setActiveTab('gallery');
          setImagePrompt('');
      } catch(e) { alert("Image failed."); } 
      finally { setIsGeneratingImage(false); }
  };

  const handleImageEditUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const base64 = await blobToBase64(file);
          setImageToEdit(base64);
          setEditImageMode(true);
      }
  };

  // --- Handlers: Mimic Studio ---
  const handleMimicVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          try {
              const base64 = await blobToBase64(file);
              setMimicVideo({ data: base64, mimeType: file.type });
          } catch(e) { console.error(e); }
      }
  };

  const handleMimicCharacterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          try {
              const base64 = await blobToBase64(file);
              setMimicCharacter(base64);
          } catch(e) { console.error(e); }
      }
  };

  const handleAnalyzeMotion = async () => {
      if (!geminiService || !mimicVideo) return;
      setIsMimicAnalyzing(true);
      try {
          const motion = await geminiService.analyzeMotion(mimicVideo.data, mimicVideo.mimeType);
          setMimicMotionPrompt(motion);
      } catch(e) { alert("Motion analysis failed"); }
      finally { setIsMimicAnalyzing(false); }
  };

  const handleGenerateMimicCharacter = async () => {
      if (!geminiService || !mimicCharacterPrompt) return;
      // Use existing image gen but separate state
      try {
          const config: ImageConfig = { prompt: mimicCharacterPrompt, aspectRatio: AspectRatio.PORTRAIT, size: ImageSize.S_1K };
          const base64 = await geminiService.generateImage(config);
          setMimicCharacter(base64);
      } catch(e) { alert("Character gen failed"); }
  };

  const handleGenerateMimicVideo = async () => {
      if (!geminiService || !mimicCharacter || !mimicMotionPrompt) return;
      setIsMimicGenerating(true);
      try {
          // Combine character + motion for Veo Image-to-Video
          // Veo Image-to-Video uses the image as start frame/ref and prompt for motion
          const config: VideoConfig = {
              prompt: `Cinematic shot. ${mimicMotionPrompt}`,
              aspectRatio: AspectRatio.PORTRAIT, // Match typical character portrait
              resolution: Resolution.HD_720P,
              image: mimicCharacter
          };
          const [uri, veoAsset] = await geminiService.generateVideo(config, undefined, 'create');
          const newAsset: GeneratedAsset = {
              id: Date.now().toString(),
              uri: uri,
              prompt: `Mimic: ${mimicMotionPrompt.substring(0, 30)}...`,
              createdAt: Date.now(),
              type: 'video',
              subtype: 'mimic',
              config,
              veoAsset
          };
          setAssets(prev => [newAsset, ...prev]);
          setActiveTab('gallery');
      } catch(e) { alert("Mimic generation failed"); }
      finally { setIsMimicGenerating(false); }
  };


  // --- Handlers: Chat & Live ---
  const handleSendMessage = async () => {
      if (!geminiService || !chatInput) return;
      const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: chatInput, timestamp: Date.now() };
      setChatMessages(prev => [...prev, userMsg]);
      setChatInput('');
      setIsChatThinking(true);

      try {
          const response = await geminiService.chat(userMsg.text, chatTool, isChatFast);
          const aiMsg: ChatMessage = { 
              id: (Date.now()+1).toString(), 
              role: 'model', 
              text: response.text, 
              timestamp: Date.now(),
              groundingMetadata: response.grounding
          };
          setChatMessages(prev => [...prev, aiMsg]);
      } catch (e) {
          alert("Chat error");
      } finally {
          setIsChatThinking(false);
      }
  };

  const toggleLiveConnection = async () => {
      if (liveStatus === 'connected') {
          sessionRef.current?.close();
          setLiveStatus('disconnected');
          return;
      }

      if (!geminiService) return;
      setLiveStatus('connecting');

      try {
          // Setup Audio Input
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
          const source = inputAudioContext.createMediaStreamSource(stream);
          const processor = inputAudioContext.createScriptProcessor(4096, 1, 1);
          
          const sessionPromise = geminiService.connectLive(
              async (msg) => {
                 // Handle incoming audio
                 const base64Audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                 if (base64Audio) {
                    nextStartTime = Math.max(nextStartTime, audioContext.currentTime);
                    const audioBuffer = await audioContext.decodeAudioData(decode(base64Audio).buffer);
                    const source = audioContext.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(audioContext.destination);
                    source.start(nextStartTime);
                    nextStartTime += audioBuffer.duration;
                 }
              },
              () => { setLiveStatus('connected'); },
              () => { setLiveStatus('disconnected'); },
              (err) => { console.error(err); setLiveStatus('disconnected'); }
          );
          
          sessionRef.current = await sessionPromise;

          processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const l = inputData.length;
              const int16 = new Int16Array(l);
              for(let i=0; i<l; i++) int16[i] = inputData[i] * 32768;
              
              const blob = {
                  data: encode(new Uint8Array(int16.buffer)),
                  mimeType: 'audio/pcm;rate=16000'
              };
              
              sessionPromise.then(session => session.sendRealtimeInput({ media: blob }));
          };
          
          source.connect(processor);
          processor.connect(inputAudioContext.destination);

      } catch (e) {
          console.error("Live connection failed", e);
          setLiveStatus('disconnected');
      }
  };

  // --- Handlers: Analysis ---
  const handleAnalysisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const base64 = await blobToBase64(file);
          setAnalysisFile({ data: base64, mimeType: file.type });
      }
  };
  
  const handleAnalyze = async () => {
      if (!geminiService || !analysisFile) return;
      setIsAnalyzing(true);
      try {
          // If audio, allow transcribe specific path or generic analysis
          if (analysisFile.mimeType.startsWith('audio') && analysisPrompt.toLowerCase().includes('transcribe')) {
              const text = await geminiService.transcribeAudio(analysisFile.data);
              setAnalysisResult(text);
          } else {
              const text = await geminiService.analyzeMedia(analysisFile.data, analysisFile.mimeType, analysisPrompt || "Describe this.");
              setAnalysisResult(text);
          }
      } catch (e) { alert("Analysis failed"); }
      finally { setIsAnalyzing(false); }
  };

  // --- Renderers ---

  const renderHeader = () => (
    <header className="flex flex-col md:flex-row md:items-center justify-between p-6 border-b border-slate-800 bg-slate-950/50 backdrop-blur-md sticky top-0 z-40 gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <SparklesIcon className="text-white w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
            Video Magic AI
          </h1>
          <p className="text-xs text-slate-500">Super App</p>
        </div>
      </div>
      <div className="flex gap-1 bg-slate-900/50 p-1 rounded-xl border border-slate-800 self-start md:self-auto overflow-x-auto max-w-full">
        <button onClick={() => setActiveTab('video')} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'video' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <VideoIcon className="w-4 h-4" /> Video
        </button>
        <button onClick={() => setActiveTab('mimic')} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'mimic' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <ActivityIcon className="w-4 h-4" /> Mimic
        </button>
        <button onClick={() => setActiveTab('image')} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'image' ? 'bg-pink-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <ImageIcon className="w-4 h-4" /> Image
        </button>
        <button onClick={() => setActiveTab('chat')} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'chat' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <ChatIcon className="w-4 h-4" /> Chat & Live
        </button>
        <button onClick={() => setActiveTab('analysis')} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'analysis' ? 'bg-green-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            <DocumentScannerIcon className="w-4 h-4" /> Analyze
        </button>
        <button onClick={() => setActiveTab('gallery')} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'gallery' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}>
            <FilmIcon className="w-4 h-4" /> Gallery
        </button>
      </div>
    </header>
  );

  const renderVideoStudio = () => (
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 pb-20">
          <div className="lg:col-span-2 space-y-6">
              {/* Main Input */}
              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                 <div className="flex justify-between items-center mb-4">
                     <h2 className="text-lg font-bold text-white flex items-center gap-2">
                         {creationMode === 'edit' ? <EditIcon className="w-5 h-5"/> : <WandIcon className="w-5 h-5"/>}
                         {creationMode === 'edit' ? 'Edit Existing Video' : creationMode === 'extend' ? 'Extend Video' : 'Create New Video'}
                     </h2>
                     <button onClick={handleEnhancePrompt} className="text-xs text-indigo-400 flex items-center gap-1 hover:text-indigo-300">
                         <SparklesIcon className="w-3 h-3" /> Enhance Prompt
                     </button>
                 </div>
                 <textarea 
                    value={prompt} 
                    onChange={e => setPrompt(e.target.value)} 
                    placeholder="Describe your video scene..." 
                    className="w-full h-32 bg-slate-950 border border-slate-800 rounded-xl p-4 text-slate-200 focus:ring-1 focus:ring-indigo-500 mb-4"
                 />
                 <div className="flex gap-2 overflow-x-auto pb-2">
                     {(creationMode === 'edit' ? EDIT_PROMPTS : SAMPLE_PROMPTS).map((p, i) => (
                         <button key={i} onClick={() => setPrompt(p)} className="text-xs bg-slate-800 px-3 py-1 rounded-full whitespace-nowrap hover:bg-slate-700 text-slate-400">{p}</button>
                     ))}
                 </div>
              </div>

              {/* Upload & Preview */}
              <div className="grid grid-cols-2 gap-4">
                 <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4 relative group hover:border-slate-700">
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer z-10"/>
                    <div className="flex flex-col items-center justify-center h-32 text-slate-500">
                        {uploadedImage ? <img src={`data:image/png;base64,${uploadedImage}`} className="h-full w-full object-cover rounded-lg"/> : (
                           <>
                              <ImagePlusIcon className="w-8 h-8 mb-2" />
                              <span className="text-xs">Upload Reference Image</span>
                           </>
                        )}
                    </div>
                 </div>
                 {editModeVideo && (
                     <div className="bg-slate-900/50 border border-indigo-500/30 rounded-2xl p-4 flex flex-col items-center justify-center">
                         <span className="text-xs text-indigo-400 mb-2 uppercase font-bold">Editing Source</span>
                         <div className="w-full h-24 bg-black rounded overflow-hidden">
                             <VideoPlayer uri={editModeVideo.uri} />
                         </div>
                         <button onClick={() => { setEditModeVideo(null); setCreationMode('generate'); setPrompt(''); }} className="text-[10px] text-red-400 mt-2 hover:underline">Cancel Edit</button>
                     </div>
                 )}
              </div>
          </div>

          <div className="space-y-6">
              {/* Settings */}
              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                  <h3 className="text-sm font-bold text-slate-400 mb-4">Settings</h3>
                  
                  <div className="space-y-4">
                      <div>
                          <label className="text-[10px] uppercase font-bold text-slate-500">Aspect Ratio</label>
                          <div className="grid grid-cols-3 gap-2 mt-1">
                              {[AspectRatio.LANDSCAPE, AspectRatio.PORTRAIT, AspectRatio.SQUARE].map(r => (
                                  <button key={r} onClick={() => setSelectedAspectRatio(r)} className={`text-xs py-2 rounded border ${selectedAspectRatio === r ? 'bg-indigo-600 border-indigo-500 text-white' : 'border-slate-800 text-slate-400'}`}>{r}</button>
                              ))}
                          </div>
                      </div>
                      
                      <div>
                          <label className="text-[10px] uppercase font-bold text-slate-500">Resolution</label>
                          <select value={selectedResolution} onChange={(e) => setSelectedResolution(e.target.value as Resolution)} className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs mt-1 text-slate-300">
                              {Object.values(Resolution).map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                      </div>

                      <div>
                          <label className="text-[10px] uppercase font-bold text-slate-500">Style</label>
                          <select value={selectedStyle} onChange={(e) => setSelectedStyle(e.target.value as VideoStyle)} className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs mt-1 text-slate-300">
                              <option value="">None</option>
                              {Object.values(VideoStyle).map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                      </div>
                  </div>
              </div>

              <button 
                onClick={handleGenerateVideo} 
                disabled={isGenerating || !prompt}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl font-bold text-white shadow-lg hover:shadow-indigo-500/20 disabled:opacity-50"
              >
                  {isGenerating ? 'Generating...' : creationMode === 'generate' ? 'Generate Video' : 'Process Edit'}
              </button>
          </div>
      </div>
  );

  const renderMimicStudio = () => (
      <div className="max-w-6xl mx-auto pb-20 grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left Column: Motion Source */}
          <div className="space-y-6">
              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-6">
                      <div className="p-2 bg-indigo-500/20 rounded-lg"><ActivityIcon className="w-5 h-5 text-indigo-400"/></div>
                      <h2 className="text-lg font-bold text-white">1. Motion Source</h2>
                  </div>

                  <div className="relative border-2 border-dashed border-slate-700 rounded-xl h-48 flex flex-col items-center justify-center bg-slate-950/50 hover:border-indigo-500 transition-colors mb-4">
                      <input type="file" accept="video/*" onChange={handleMimicVideoUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                      {mimicVideo ? (
                          <div className="text-center">
                              <VideoIcon className="w-10 h-10 text-indigo-500 mx-auto mb-2"/>
                              <p className="text-xs text-indigo-400">Video Loaded</p>
                          </div>
                      ) : (
                          <div className="text-center text-slate-500">
                              <VideoIcon className="w-10 h-10 mx-auto mb-2 opacity-50"/>
                              <p className="text-xs">Upload Reference Video</p>
                          </div>
                      )}
                  </div>

                  <button 
                      onClick={handleAnalyzeMotion} 
                      disabled={!mimicVideo || isMimicAnalyzing}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-bold text-sm text-white disabled:opacity-50 mb-4"
                  >
                      {isMimicAnalyzing ? 'Extracting Motion...' : 'Analyze Motion Pattern'}
                  </button>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                      <label className="text-[10px] uppercase font-bold text-slate-500 mb-2 block">Extracted Motion</label>
                      <textarea 
                          value={mimicMotionPrompt}
                          onChange={e => setMimicMotionPrompt(e.target.value)}
                          placeholder="Motion description will appear here..."
                          className="w-full h-24 bg-transparent text-sm text-slate-300 focus:outline-none resize-none"
                      />
                  </div>
              </div>
          </div>

          {/* Right Column: Target & Generate */}
          <div className="space-y-6">
              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                  <div className="flex items-center gap-3 mb-6">
                      <div className="p-2 bg-pink-500/20 rounded-lg"><UserIcon className="w-5 h-5 text-pink-400"/></div>
                      <h2 className="text-lg font-bold text-white">2. Target Character</h2>
                  </div>

                  <div className="flex gap-4 mb-4">
                      <div className="flex-1 relative border-2 border-dashed border-slate-700 rounded-xl h-40 flex flex-col items-center justify-center bg-slate-950/50 hover:border-pink-500 transition-colors">
                          <input type="file" accept="image/*" onChange={handleMimicCharacterUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                          {mimicCharacter ? <img src={`data:image/png;base64,${mimicCharacter}`} className="h-full object-contain"/> : <div className="text-center text-slate-500"><UserIcon className="w-8 h-8 mx-auto mb-2"/><span>Upload Image</span></div>}
                      </div>
                      <div className="flex-1 flex flex-col gap-2">
                          <textarea 
                             value={mimicCharacterPrompt}
                             onChange={e => setMimicCharacterPrompt(e.target.value)}
                             placeholder="Or generate new: 'A futuristic robot'..."
                             className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-2 text-xs text-slate-300 resize-none"
                          />
                          <button onClick={handleGenerateMimicCharacter} className="py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs text-white">Generate New</button>
                      </div>
                  </div>
              </div>

              <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                   <div className="flex items-center gap-3 mb-6">
                      <div className="p-2 bg-green-500/20 rounded-lg"><FilmIcon className="w-5 h-5 text-green-400"/></div>
                      <h2 className="text-lg font-bold text-white">3. Animation</h2>
                  </div>
                  
                  <button 
                      onClick={handleGenerateMimicVideo}
                      disabled={!mimicCharacter || !mimicMotionPrompt || isMimicGenerating}
                      className="w-full py-4 bg-gradient-to-r from-green-600 to-teal-600 rounded-xl font-bold text-white shadow-lg hover:shadow-green-500/20 disabled:opacity-50"
                  >
                      {isMimicGenerating ? 'Generating Animation...' : 'Animate Character'}
                  </button>
              </div>
          </div>
      </div>
  );

  const renderImageStudio = () => (
      <div className="max-w-4xl mx-auto pb-20">
          <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 mb-6">
               <div className="flex gap-4 mb-4 border-b border-slate-800 pb-4">
                   <button onClick={() => setEditImageMode(false)} className={`pb-2 text-sm font-medium ${!editImageMode ? 'text-pink-500 border-b-2 border-pink-500' : 'text-slate-400'}`}>Generate Image</button>
                   <button onClick={() => setEditImageMode(true)} className={`pb-2 text-sm font-medium ${editImageMode ? 'text-pink-500 border-b-2 border-pink-500' : 'text-slate-400'}`}>Edit Image</button>
               </div>

               {editImageMode && (
                   <div className="mb-4 relative border-2 border-dashed border-slate-700 rounded-xl h-40 flex flex-col items-center justify-center hover:border-slate-500 transition-colors bg-slate-950/50">
                       <input type="file" accept="image/*" onChange={handleImageEditUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                       {imageToEdit ? <img src={`data:image/png;base64,${imageToEdit}`} className="h-full object-contain"/> : <div className="text-center text-slate-500"><ImagePlusIcon className="w-8 h-8 mx-auto mb-2"/><span>Upload Image to Edit</span></div>}
                   </div>
               )}

               <textarea 
                 value={imagePrompt}
                 onChange={e => setImagePrompt(e.target.value)}
                 placeholder={editImageMode ? "Instructions: 'Add a hat', 'Make it sketchy'..." : "Describe the image to generate..."}
                 className="w-full h-24 bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 mb-4 focus:ring-1 focus:ring-pink-500"
               />

               {!editImageMode && (
                   <div className="grid grid-cols-2 gap-4 mb-4">
                       <div>
                           <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Aspect Ratio</label>
                           <select value={imageAspectRatio} onChange={e => setImageAspectRatio(e.target.value as AspectRatio)} className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-300">
                               {Object.values(AspectRatio).map(r => <option key={r} value={r}>{r}</option>)}
                           </select>
                       </div>
                       <div>
                           <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Size</label>
                           <select value={imageSize} onChange={e => setImageSize(e.target.value as ImageSize)} className="w-full bg-slate-950 border border-slate-800 rounded p-2 text-xs text-slate-300">
                               {Object.values(ImageSize).map(s => <option key={s} value={s}>{s}</option>)}
                           </select>
                       </div>
                   </div>
               )}

               <button onClick={handleGenerateImage} disabled={isGeneratingImage || !imagePrompt} className="w-full py-3 bg-pink-600 rounded-xl font-bold text-white hover:bg-pink-500 transition-colors disabled:opacity-50">
                   {isGeneratingImage ? 'Processing...' : editImageMode ? 'Edit Image' : 'Generate Image'}
               </button>
          </div>
      </div>
  );

  const renderChatAndLive = () => (
      <div className="max-w-4xl mx-auto pb-20 grid grid-cols-1 md:grid-cols-3 gap-6 h-[600px]">
          {/* Controls Sidebar */}
          <div className="md:col-span-1 bg-slate-900/50 border border-slate-800 rounded-2xl p-4 flex flex-col gap-4">
              <div className="p-4 bg-slate-950 rounded-xl border border-slate-800">
                  <h3 className="text-xs font-bold text-slate-400 uppercase mb-3">Modes</h3>
                  
                  <button onClick={() => setLiveConnected(false)} className={`w-full flex items-center gap-2 p-2 rounded mb-2 text-sm ${!liveConnected ? 'bg-blue-600/20 text-blue-400 border border-blue-500/50' : 'text-slate-400 hover:bg-slate-800'}`}>
                      <ChatIcon className="w-4 h-4"/> Text Chat
                  </button>
                  <button onClick={() => setLiveConnected(true)} className={`w-full flex items-center gap-2 p-2 rounded text-sm ${liveConnected ? 'bg-red-600/20 text-red-400 border border-red-500/50' : 'text-slate-400 hover:bg-slate-800'}`}>
                      <MicIcon className="w-4 h-4"/> Live Voice
                  </button>
              </div>

              {!liveConnected && (
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex-1">
                      <h3 className="text-xs font-bold text-slate-400 uppercase mb-3">Tools</h3>
                      
                      <button onClick={() => setChatTool(chatTool === 'thinking' ? 'none' : 'thinking')} className={`w-full flex items-center gap-2 p-2 rounded mb-2 text-xs ${chatTool === 'thinking' ? 'bg-purple-600 text-white' : 'bg-slate-900 text-slate-400'}`}>
                          <BrainIcon className="w-3 h-3"/> Thinking (Pro)
                      </button>
                      <button onClick={() => setChatTool(chatTool === 'search' ? 'none' : 'search')} className={`w-full flex items-center gap-2 p-2 rounded mb-2 text-xs ${chatTool === 'search' ? 'bg-green-600 text-white' : 'bg-slate-900 text-slate-400'}`}>
                          <GlobeIcon className="w-3 h-3"/> Search
                      </button>
                      <button onClick={() => setChatTool(chatTool === 'maps' ? 'none' : 'maps')} className={`w-full flex items-center gap-2 p-2 rounded mb-2 text-xs ${chatTool === 'maps' ? 'bg-orange-600 text-white' : 'bg-slate-900 text-slate-400'}`}>
                          <MapIcon className="w-3 h-3"/> Maps
                      </button>

                      <div className="mt-4 pt-4 border-t border-slate-800">
                           <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                               <input type="checkbox" checked={isChatFast} onChange={e => setIsChatFast(e.target.checked)} className="rounded bg-slate-800 border-slate-700"/>
                               <BoltIcon className="w-3 h-3 text-yellow-400"/> Fast Mode (Flash Lite)
                           </label>
                      </div>
                  </div>
              )}
          </div>

          {/* Main Content Area */}
          <div className="md:col-span-2 bg-slate-900/50 border border-slate-800 rounded-2xl flex flex-col overflow-hidden relative">
              
              {liveConnected ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 bg-black/50">
                      <div className={`w-32 h-32 rounded-full flex items-center justify-center mb-8 transition-all duration-500 ${liveStatus === 'connected' ? 'bg-red-500/20 shadow-[0_0_50px_rgba(239,68,68,0.4)] animate-pulse' : 'bg-slate-800'}`}>
                          <MicIcon className={`w-12 h-12 ${liveStatus === 'connected' ? 'text-red-500' : 'text-slate-500'}`}/>
                      </div>
                      <h2 className="text-xl font-bold text-white mb-2">Gemini Live</h2>
                      <p className="text-sm text-slate-400 mb-8">{liveStatus === 'connected' ? 'Listening...' : liveStatus === 'connecting' ? 'Connecting...' : 'Ready to Connect'}</p>
                      
                      <button onClick={toggleLiveConnection} className={`px-8 py-3 rounded-full font-bold transition-all ${liveStatus === 'connected' ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-white text-black hover:bg-slate-200'}`}>
                          {liveStatus === 'connected' ? 'End Session' : 'Start Conversation'}
                      </button>

                      {liveStatus === 'connected' && <div className="mt-8 flex gap-1 h-8 items-end">
                          {[1,2,3,4,5].map(i => <div key={i} className="w-2 bg-red-500 rounded-full animate-bounce" style={{height: Math.random()*32+'px', animationDelay: i*0.1+'s'}}/>)}
                      </div>}
                  </div>
              ) : (
                  <>
                      {/* Chat Messages */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                          {chatMessages.length === 0 && <div className="text-center text-slate-600 mt-20"><ChatIcon className="w-12 h-12 mx-auto mb-2 opacity-20"/>Start chatting...</div>}
                          {chatMessages.map(msg => (
                              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                  <div className={`max-w-[80%] p-3 rounded-xl text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-200'}`}>
                                      {msg.text}
                                      {msg.groundingMetadata && (
                                          <div className="mt-2 pt-2 border-t border-white/10 text-[10px] text-white/50">
                                              Sources found via Grounding
                                          </div>
                                      )}
                                  </div>
                              </div>
                          ))}
                          {isChatThinking && <div className="flex justify-start"><div className="bg-slate-800 p-3 rounded-xl"><LoaderIcon className="w-4 h-4 animate-spin text-slate-400"/></div></div>}
                      </div>
                      {/* Chat Input */}
                      <div className="p-4 bg-slate-950 border-t border-slate-800 flex gap-2">
                          <input 
                              value={chatInput} 
                              onChange={e => setChatInput(e.target.value)} 
                              onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
                              placeholder="Type a message..." 
                              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 text-sm text-white focus:outline-none focus:border-blue-500"
                          />
                          <button onClick={handleSendMessage} disabled={!chatInput} className="bg-blue-600 p-2 rounded-lg text-white disabled:opacity-50"><ArrowUpRightIcon className="w-5 h-5"/></button>
                      </div>
                  </>
              )}
          </div>
      </div>
  );

  const renderAnalysis = () => (
      <div className="max-w-4xl mx-auto pb-20">
          <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2"><DocumentScannerIcon className="w-6 h-6 text-green-500"/> Content Analysis</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div className="border-2 border-dashed border-slate-700 rounded-xl h-48 flex flex-col items-center justify-center bg-slate-950/50 relative">
                      <input type="file" onChange={handleAnalysisUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                      {analysisFile ? (
                          <div className="text-center">
                              {analysisFile.mimeType.includes('image') ? <ImageIcon className="w-8 h-8 text-green-500 mx-auto"/> : <VideoIcon className="w-8 h-8 text-green-500 mx-auto"/>}
                              <p className="text-xs text-green-400 mt-2">File Loaded</p>
                          </div>
                      ) : (
                          <div className="text-center text-slate-500">
                              <ExpandIcon className="w-8 h-8 mx-auto mb-2"/>
                              <p>Upload Image, Video or Audio</p>
                          </div>
                      )}
                  </div>
                  <div>
                      <textarea 
                        value={analysisPrompt} 
                        onChange={e => setAnalysisPrompt(e.target.value)}
                        placeholder="Ask something about the file... or 'Transcribe' for audio."
                        className="w-full h-48 bg-slate-950 border border-slate-800 rounded-xl p-4 text-slate-200 resize-none focus:ring-1 focus:ring-green-500"
                      />
                  </div>
              </div>

              <button onClick={handleAnalyze} disabled={isAnalyzing || !analysisFile} className="w-full py-3 bg-green-600 hover:bg-green-500 rounded-xl font-bold text-white disabled:opacity-50 mb-6">
                  {isAnalyzing ? 'Analyzing...' : 'Run Analysis'}
              </button>

              {analysisResult && (
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                      <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Result</h3>
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{analysisResult}</p>
                  </div>
              )}
          </div>
      </div>
  );

  const renderGallery = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-20">
        {assets.map((asset) => (
        <div key={asset.id} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden group hover:border-indigo-500/30 transition-colors flex flex-col">
            <div className="relative aspect-video bg-black flex items-center justify-center">
                {asset.type === 'video' ? (
                     <VideoPlayer uri={asset.uri} audioUri={asset.audioUri} />
                ) : asset.type === 'image' ? (
                     <img src={`data:image/png;base64,${asset.uri}`} className="w-full h-full object-cover" />
                ) : (
                     <div className="text-center p-4">
                         <MusicIcon className="w-12 h-12 text-pink-500 mx-auto mb-2"/>
                         <audio controls src={`data:audio/mp3;base64,${asset.uri}`} className="w-full"/>
                     </div>
                )}
                <div className="absolute top-2 left-2">
                    <span className="text-[10px] uppercase bg-slate-900/90 text-slate-200 px-1.5 py-0.5 rounded backdrop-blur-sm border border-slate-700">
                        {asset.subtype || asset.type}
                    </span>
                </div>
            </div>
            
            <div className="p-4 flex-1 flex flex-col">
                <p className="text-sm text-slate-300 line-clamp-2 mb-4" title={asset.prompt}>{asset.prompt}</p>
                
                {asset.type === 'video' && (
                    <div className="mt-auto grid grid-cols-2 gap-2">
                        <button onClick={() => initEditVideo(asset, 'edit')} className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300">
                            <EditIcon className="w-3 h-3" /> Edit
                        </button>
                        <button onClick={() => initEditVideo(asset, 'extend')} className="flex items-center justify-center gap-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300">
                            <ExpandIcon className="w-3 h-3" /> Extend
                        </button>
                    </div>
                )}
            </div>
        </div>
        ))}
        {assets.length === 0 && (
            <div className="col-span-full text-center py-20 text-slate-500">
                <FilmIcon className="w-16 h-16 mx-auto mb-4 opacity-20" />
                <p>No assets created yet.</p>
            </div>
        )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
      {!apiKey && <ApiKeyModal onSave={setApiKey} />}
      
      {renderHeader()}

      <main className="p-4 md:p-8 max-w-7xl mx-auto">
        {activeTab === 'video' && renderVideoStudio()}
        {activeTab === 'mimic' && renderMimicStudio()}
        {activeTab === 'image' && renderImageStudio()}
        {activeTab === 'chat' && renderChatAndLive()}
        {activeTab === 'analysis' && renderAnalysis()}
        {activeTab === 'gallery' && renderGallery()}
      </main>
    </div>
  );
};

export default App;