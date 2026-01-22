"use client";
import React, { useState, useEffect, useRef } from 'react';
import { Save, Plus, Trash2, Home, CheckCircle, MousePointer2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

// --- KONSTANTA ---
const CANVAS_WIDTH = 300;
const CANVAS_HEIGHT = 900;
const PHOTO_WIDTH = 250;
const PHOTO_HEIGHT = 140.625; // 16:9

interface PhotoLayout {
  x: number; y: number; scale: number; rotation: number;
}

interface FrameData {
  id: string;
  name: string;
  imageUrl: string; 
  photoCount: 3 | 4;
  layout: PhotoLayout[];
}

const DUMMY_PHOTO = "https://images.unsplash.com/photo-1595435934249-fd96360c7378?auto=format&fit=crop&w=500&q=80";

export default function AdminPage() {
  const [frames, setFrames] = useState<FrameData[]>([]);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0); 
  
  // Drag & Drop State
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number, mouseY: number, itemX: number, itemY: number } | null>(null);
  
  const [showSaveNotif, setShowSaveNotif] = useState(false);

  // --- 1. LOAD DATA ---
  useEffect(() => {
    const savedFrames = localStorage.getItem('MY_FRAMES');
    if (savedFrames) {
      try {
        const parsed = JSON.parse(savedFrames);
        setFrames(parsed);
        if (parsed.length > 0) setSelectedFrameId(parsed[0].id);
      } catch (e) {
        console.error("Gagal memuat frame:", e);
      }
    }
  }, []);

  const activeFrame = frames.find(f => f.id === selectedFrameId);
  const activeLayoutItem = activeFrame?.layout[selectedIdx];

  // --- 2. HANDLERS ---
  const saveToStorage = (data: FrameData[]) => {
      localStorage.setItem('MY_FRAMES', JSON.stringify(data));
  };

  const handleManualSave = () => {
      saveToStorage(frames);
      setShowSaveNotif(true);
      setTimeout(() => setShowSaveNotif(false), 2000);
  };

  const handleAddNewFrame = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        const newFrame: FrameData = {
            id: uuidv4(),
            name: `Frame Baru ${frames.length + 1}`,
            imageUrl: reader.result as string,
            photoCount: 3, 
            layout: [
                { x: 0, y: 0, scale: 1, rotation: 0 },
                { x: 0, y: 200, scale: 1, rotation: 0 },
                { x: 0, y: 400, scale: 1, rotation: 0 }
            ]
        };
        const updatedFrames = [...frames, newFrame];
        setFrames(updatedFrames);
        setSelectedFrameId(newFrame.id);
        setSelectedIdx(0);
        saveToStorage(updatedFrames);
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteFrame = (id: string) => {
      if(!confirm("Hapus frame ini?")) return;
      const updated = frames.filter(f => f.id !== id);
      setFrames(updated);
      if (selectedFrameId === id) setSelectedFrameId(updated[0]?.id || null);
      saveToStorage(updated);
  };

  const handleUpdateLayout = (key: keyof PhotoLayout, value: number) => {
      if (!activeFrame) return;
      
      const newLayouts = [...activeFrame.layout];
      if (newLayouts[selectedIdx]) {
          newLayouts[selectedIdx] = { ...newLayouts[selectedIdx], [key]: value };
          const updatedFrame = { ...activeFrame, layout: newLayouts };
          updateFrameInList(updatedFrame);
      }
  };

  const handleUpdatePhotoCount = (count: 3 | 4) => {
      if (!activeFrame) return;
      
      let newLayout = [...activeFrame.layout];
      if (count > newLayout.length) {
          for (let i = newLayout.length; i < count; i++) {
              newLayout.push({ x: 0, y: 100 + (i * 150), scale: 1, rotation: 0 });
          }
      } else if (count < newLayout.length) {
          newLayout = newLayout.slice(0, count);
      }

      const updatedFrame = { ...activeFrame, photoCount: count, layout: newLayout };
      updateFrameInList(updatedFrame);
      setSelectedIdx(0);
  };

  const updateFrameInList = (updatedFrame: FrameData) => {
      const newFrames = frames.map(f => f.id === updatedFrame.id ? updatedFrame : f);
      setFrames(newFrames);
  };

  // --- DRAG & DROP LOGIC ---
  const handlePointerDown = (e: React.PointerEvent, index: number) => {
      if(!activeFrame) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
      setSelectedIdx(index);
      setIsDragging(true);
      const item = activeFrame.layout[index];
      dragStartRef.current = { mouseX: e.clientX, mouseY: e.clientY, itemX: item.x, itemY: item.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
      if (!isDragging || !activeFrame || !dragStartRef.current) return;
      const scaleFactor = 0.75; 
      const dx = (e.clientX - dragStartRef.current.mouseX) / scaleFactor;
      const dy = (e.clientY - dragStartRef.current.mouseY) / scaleFactor;
      const newX = Math.round(dragStartRef.current.itemX + dx);
      const newY = Math.round(dragStartRef.current.itemY + dy);
      
      const newLayouts = [...activeFrame.layout];
      if (newLayouts[selectedIdx]) {
          newLayouts[selectedIdx] = { ...newLayouts[selectedIdx], x: newX, y: newY };
          setFrames(prev => prev.map(f => f.id === activeFrame.id ? { ...f, layout: newLayouts } : f));
      }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
      setIsDragging(false);
      dragStartRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const getBoxStyle = (idx: number) => {
      if (!activeFrame || !activeFrame.layout[idx]) return {};
      const adj = activeFrame.layout[idx];
      const totalH = (PHOTO_HEIGHT * activeFrame.photoCount) + (10 * (activeFrame.photoCount - 1));
      const startY = (CANVAS_HEIGHT - totalH) / 2;
      const defaultTop = startY + (idx * (PHOTO_HEIGHT + 10));
      const defaultLeft = (CANVAS_WIDTH - PHOTO_WIDTH) / 2;

      return {
          position: 'absolute' as const,
          top: defaultTop, 
          left: defaultLeft,
          width: PHOTO_WIDTH,
          height: PHOTO_HEIGHT,
          transform: `translate(${adj.x}px, ${adj.y}px) scale(${adj.scale}) rotate(${adj.rotation}deg)`,
          zIndex: selectedIdx === idx ? 20 : 10,
          border: selectedIdx === idx ? '3px solid #FF6B6B' : '2px dashed #555',
          backgroundColor: selectedIdx === idx ? 'rgba(255, 107, 107, 0.2)' : 'transparent',
          cursor: isDragging ? 'grabbing' : 'grab',
          touchAction: 'none'
      };
  };

  return (
    <div className="flex h-screen bg-white text-black overflow-hidden font-sans">
        
        {/* HEADER */}
        <div className="absolute top-0 left-0 right-0 h-16 border-b-4 border-black bg-white flex items-center justify-between px-6 z-50">
            <div className="flex items-center gap-4">
                <button onClick={() => window.location.href='/'} className="flex items-center gap-2 text-black hover:text-red-600 transition-colors bg-white px-4 py-2 rounded-lg border-2 border-black shadow-[4px_4px_0px_black] hover:shadow-none hover:translate-y-1 active:translate-y-1 active:shadow-none">
                    <Home size={18} />
                    <span className="text-sm font-bold">KEMBALI KE HOME</span>
                </button>
            </div>
            <div className="text-black font-bold tracking-widest text-2xl">FRAME EDITOR</div>
            <div className="w-32"></div>
        </div>

        {/* NOTIFIKASI SAVE */}
        {showSaveNotif && (
            <div className="absolute top-24 right-6 bg-green-500 text-white px-6 py-3 rounded-xl shadow-[4px_4px_0px_black] border-2 border-black flex items-center gap-3 animate-in slide-in-from-right z-[100]">
                <CheckCircle size={24}/>
                <span className="font-bold">Konfigurasi Tersimpan!</span>
            </div>
        )}

        {/* CONTENT */}
        <div className="flex flex-1 pt-16 w-full">
            
            {/* KIRI: LIST FRAMES */}
            <div className="w-72 border-r-4 border-black flex flex-col bg-gray-50 shrink-0">
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                    {frames.map(f => (
                        <div key={f.id} onClick={() => { setSelectedFrameId(f.id); setSelectedIdx(0); }} className={`p-3 rounded-lg cursor-pointer flex items-center gap-3 border-2 transition-all ${selectedFrameId === f.id ? 'bg-yellow-200 border-black shadow-[3px_3px_0px_black] translate-x-1' : 'bg-white border-gray-300 hover:bg-gray-100 hover:border-black'}`}>
                            <div className="w-10 h-10 bg-gray-200 rounded border-2 border-black overflow-hidden flex-shrink-0">
                                <img src={f.imageUrl} className="w-full h-full object-cover" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold truncate">{f.name}</p>
                                <p className="text-[10px] text-gray-600 font-mono">{f.photoCount} Pose</p>
                            </div>
                            <button onClick={(e) => { e.stopPropagation(); handleDeleteFrame(f.id); }} className="text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"><Trash2 size={16}/></button>
                        </div>
                    ))}
                </div>
                <div className="p-4 border-t-4 border-black bg-white">
                    <label className="flex items-center justify-center gap-2 w-full bg-[#4ECDC4] text-white py-3 rounded-lg font-bold cursor-pointer border-2 border-black shadow-[4px_4px_0px_black] hover:shadow-none hover:translate-y-1 transition-all active:bg-[#3dbdb4]">
                        <Plus size={20}/> TAMBAH FRAME
                        <input type="file" className="hidden" accept="image/png" onChange={handleAddNewFrame} />
                    </label>
                </div>
            </div>

            {/* TENGAH: CANVAS EDITOR */}
            <div className="flex-1 bg-gray-100 flex items-center justify-center relative overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/graphy.png')]" onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerLeave={handlePointerUp}>
                {activeFrame ? (
                    <div className="relative shadow-2xl border-4 border-black bg-white transition-transform" style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT, transform: 'scale(0.75)' }}>
                        {activeFrame.layout.map((_, i) => (
                            <div key={i} onPointerDown={(e) => handlePointerDown(e, i)} style={getBoxStyle(i)}>
                                <div className="w-full h-full bg-gray-200 flex items-center justify-center overflow-hidden">
                                    <img src={DUMMY_PHOTO} className="w-full h-full object-cover opacity-60 pointer-events-none grayscale" />
                                </div>
                                <div className="absolute top-0 left-0 bg-black text-white text-xs px-2 py-0.5 font-bold border-br-lg pointer-events-none">#{i+1}</div>
                                {selectedIdx === i && <div className="absolute inset-0 border-2 border-white/50 pointer-events-none"></div>}
                            </div>
                        ))}
                        <img src={activeFrame.imageUrl} className="absolute inset-0 w-full h-full object-cover z-30 pointer-events-none" />
                    </div>
                ) : (
                    <div className="text-gray-400 text-2xl font-bold flex flex-col items-center opacity-50">
                        <Home size={64} className="mb-4"/>
                        Pilih atau Tambah Frame
                    </div>
                )}
            </div>

            {/* KANAN: CONFIG PANEL */}
            {activeFrame && (
                <div className="w-80 border-l-4 border-black bg-white flex flex-col shrink-0 h-full overflow-hidden">
                    <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-6">
                        
                        {/* Info Dasar */}
                        <div className="space-y-3 pb-4 border-b-2 border-dashed border-gray-300">
                            <label className="text-xs text-gray-500 font-bold tracking-widest block">NAMA FRAME</label>
                            <input type="text" value={activeFrame.name} onChange={(e) => updateFrameInList({...activeFrame, name: e.target.value})} className="w-full bg-gray-50 border-2 border-black p-2 rounded text-sm font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4ECDC4]" />
                        </div>

                        <div className="space-y-3 pb-4 border-b-2 border-dashed border-gray-300">
                            <label className="text-xs text-gray-500 font-bold tracking-widest block">JUMLAH POSE</label>
                            <div className="flex gap-2">
                                {[3, 4].map(num => (
                                    <button key={num} onClick={() => handleUpdatePhotoCount(num as 3|4)} className={`flex-1 py-2 rounded text-sm font-bold border-2 border-black transition-all ${activeFrame.photoCount === num ? 'bg-[#FF6B6B] text-white shadow-[2px_2px_0px_black] -translate-y-0.5' : 'bg-white text-gray-500 hover:bg-gray-100'}`}>
                                        {num} POSE
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Editor Layout */}
                        <div className="p-4 bg-yellow-50 rounded-xl border-2 border-black shadow-[4px_4px_0px_black]">
                            <div className="flex justify-between items-center mb-4 pb-2 border-b border-black/10">
                                <p className="text-sm font-black text-black flex items-center gap-2 uppercase tracking-wide"><MousePointer2 size={16}/> EDIT POSISI</p>
                                <div className="flex gap-1">
                                    {activeFrame.layout.map((_, idx) => (
                                        <button key={idx} onClick={() => setSelectedIdx(idx)} className={`w-6 h-6 rounded text-xs font-bold border border-black ${selectedIdx === idx ? 'bg-black text-white' : 'bg-white text-black'}`}>{idx+1}</button>
                                    ))}
                                </div>
                            </div>
                            
                            {activeLayoutItem ? (
                                <div className="space-y-4">
                                    {/* Scale Controls */}
                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 mb-1 block">SCALE (ZOOM)</label>
                                        <div className="flex items-center gap-2 border-2 border-black bg-white rounded px-2 py-1">
                                            <input type="range" min="0.5" max="2" step="0.05" value={activeLayoutItem.scale} onChange={(e) => handleUpdateLayout('scale', parseFloat(e.target.value))} className="flex-1 h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer accent-[#FF6B6B]" />
                                            <input type="number" step="0.05" value={activeLayoutItem.scale} onChange={(e) => handleUpdateLayout('scale', parseFloat(e.target.value))} className="w-16 py-1 text-sm font-mono text-center outline-none border-l-2 border-dashed border-gray-300 pl-2" />
                                        </div>
                                    </div>

                                    {/* Rotation Controls */}
                                    <div>
                                        <label className="text-[10px] font-bold text-gray-500 mb-1 block">ROTASI (DERAJAT)</label>
                                        <div className="flex items-center gap-2 border-2 border-black bg-white rounded px-2 py-1">
                                            <input type="range" min="-45" max="45" step="1" value={activeLayoutItem.rotation} onChange={(e) => handleUpdateLayout('rotation', parseInt(e.target.value))} className="flex-1 h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer accent-[#4ECDC4]" />
                                            <input type="number" value={activeLayoutItem.rotation} onChange={(e) => handleUpdateLayout('rotation', parseInt(e.target.value))} className="w-16 py-1 text-sm font-mono text-center outline-none border-l-2 border-dashed border-gray-300 pl-2" />
                                        </div>
                                    </div>

                                    {/* Manual Input X/Y */}
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 mb-1 block">POSISI X</label>
                                            <div className="flex items-center border-2 border-black bg-white rounded px-2">
                                                <input type="number" value={Math.round(activeLayoutItem.x)} onChange={(e) => handleUpdateLayout('x', parseInt(e.target.value))} className="w-full py-2 text-sm font-mono outline-none" />
                                                <span className="text-[10px] text-gray-400 font-bold">px</span>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-bold text-gray-500 mb-1 block">POSISI Y</label>
                                            <div className="flex items-center border-2 border-black bg-white rounded px-2">
                                                <input type="number" value={Math.round(activeLayoutItem.y)} onChange={(e) => handleUpdateLayout('y', parseInt(e.target.value))} className="w-full py-2 text-sm font-mono outline-none" />
                                                <span className="text-[10px] text-gray-400 font-bold">px</span>
                                            </div>
                                        </div>
                                    </div>

                                    <button onClick={() => { handleUpdateLayout('x',0); handleUpdateLayout('y',0); handleUpdateLayout('scale',1); handleUpdateLayout('rotation',0); }} className="w-full text-xs font-bold bg-white py-2 rounded text-black border-2 border-black shadow-sm hover:bg-gray-100 active:translate-y-0.5">RESET DEFAULT</button>
                                </div>
                            ) : (
                                <div className="text-center py-4 text-xs font-bold text-red-500 bg-red-50 rounded border border-red-200">
                                    Slot foto tidak tersedia
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="p-4 border-t-2 border-black bg-white">
                        <button onClick={handleManualSave} className="w-full bg-[#FFE15D] text-black py-4 rounded-xl font-black text-lg flex items-center justify-center gap-3 border-4 border-black shadow-[6px_6px_0px_black] hover:shadow-none hover:translate-y-1 active:translate-y-1 active:shadow-none transition-all">
                            <Save size={24} strokeWidth={3}/> SIMPAN KONFIGURASI
                        </button>
                    </div>
                </div>
            )}
        </div>
    </div>
  );
}