"use client";
import React, { useState, useRef } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import ManualCrop from '@/components/ManualCrop'; 
import { Camera, FileText, Download, Trash2, Plus, Loader2, Pencil } from 'lucide-react';

export default function MagicScanner() {
  const [view, setView] = useState('camera'); 
  const [tempImage, setTempImage] = useState(null); 
  const [pages, setPages] = useState([]);       // display URLs
  const [blobs, setBlobs] = useState([]);        // processed blobs for PDF
  const [originals, setOriginals] = useState([]); // original captured images for re-editing
  const [loading, setLoading] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null); // which page is being re-edited
  const [detectedCorners, setDetectedCorners] = useState(null);

  const webcamRef = useRef(null);

  // ── CAPTURE → AUTO-DETECT → AUTO-PROCESS or MANUAL CROP ──
  const handleCapture = async () => {
    const imageSrc = webcamRef.current.getScreenshot();
    setTempImage(imageSrc);
    setLoading(true);
    setView('processing');

    try {
      const rawBlob = await fetch(imageSrc).then(res => res.blob());

      // Step 1: Detect document corners and get confidence score
      const detectForm = new FormData();
      detectForm.append('file', rawBlob);
      const detectRes = await axios.post('http://localhost:8000/detect-corners', detectForm);
      const { corners, confidence } = detectRes.data;

      if (confidence >= 0.6 && corners && corners.length === 4) {
        // HIGH CONFIDENCE: Auto-crop + perspective correct + deskew + filter
        const formData = new FormData();
        formData.append('file', rawBlob);
        formData.append('corners', JSON.stringify(corners));
        formData.append('horizontal_tilt', '0');
        formData.append('vertical_tilt', '0');

        const response = await axios.post('http://localhost:8000/scan-pro', formData, {
          responseType: 'blob'
        });

        const processedBlob = response.data;
        setBlobs(prev => [...prev, processedBlob]);
        setPages(prev => [...prev, URL.createObjectURL(processedBlob)]);
        setOriginals(prev => [...prev, imageSrc]);
        setView('gallery');
        setTempImage(null);
      } else {
        // LOW CONFIDENCE: Show manual crop UI with pre-populated corners
        setDetectedCorners(corners && corners.length === 4 ? corners : null);
        setEditingIndex(null); // null means adding a new page
        setLoading(false);
        setView('crop');
      }
    } catch (e) {
      console.error("Auto-processing failed:", e);
      alert("Auto scan failed. Check if Backend is running.");
      setView('camera');
    } finally {
      setLoading(false);
    }
  };

  // ── EDIT: User wants to manually adjust a page ──
  const startEdit = async (index) => {
    const originalImage = originals[index];
    setTempImage(originalImage);
    setEditingIndex(index);

    // Try to detect corners for pre-populating the manual crop
    try {
      const rawBlob = await fetch(originalImage).then(res => res.blob());
      const detectForm = new FormData();
      detectForm.append('file', rawBlob);

      const detectRes = await axios.post('http://localhost:8000/detect-corners', detectForm);
      const { corners } = detectRes.data;
      setDetectedCorners(corners.length === 4 ? corners : null);
    } catch (e) {
      setDetectedCorners(null);
    }

    setView('crop');
  };

  // ── MANUAL CROP CONFIRM: replaces the page at editingIndex (or adds new) ──
  const handleCropConfirm = async (cropData) => {
    setLoading(true);
    const rawBlob = await fetch(tempImage).then(res => res.blob());
    const formData = new FormData();
    formData.append('file', rawBlob);
    formData.append('corners', JSON.stringify(cropData.points));
    formData.append('horizontal_tilt', cropData.horizontalTilt.toString());
    formData.append('vertical_tilt', cropData.verticalTilt.toString());

    try {
      const response = await axios.post('http://localhost:8000/scan-pro', formData, {
        responseType: 'blob'
      });
      
      const processedBlob = response.data;
      const newUrl = URL.createObjectURL(processedBlob);

      if (editingIndex !== null) {
        // Replace existing page
        URL.revokeObjectURL(pages[editingIndex]);
        setPages(prev => prev.map((p, i) => i === editingIndex ? newUrl : p));
        setBlobs(prev => prev.map((b, i) => i === editingIndex ? processedBlob : b));
      } else {
        // Add new page
        setPages(prev => [...prev, newUrl]);
        setBlobs(prev => [...prev, processedBlob]);
        setOriginals(prev => [...prev, tempImage]);
      }

      setView('gallery');
      setTempImage(null);
      setEditingIndex(null);
      setDetectedCorners(null);
    } catch (e) {
      alert("Magic Filter failed. Check if Backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const cancelEdit = () => {
    // If editing an existing page, go back to gallery; if from a new capture, go to camera
    if (editingIndex !== null || pages.length > 0) {
      setView('gallery');
    } else {
      setView('camera');
    }
    setTempImage(null);
    setEditingIndex(null);
    setDetectedCorners(null);
  };

  // ── DELETE PAGE ──
  const deletePage = (index) => {
    URL.revokeObjectURL(pages[index]);
    
    setPages(prev => prev.filter((_, i) => i !== index));
    setBlobs(prev => prev.filter((_, i) => i !== index));
    setOriginals(prev => prev.filter((_, i) => i !== index));
    
    if (pages.length <= 1) setView('camera');
  };

  // ── DOWNLOAD PDF ──
  const downloadPdf = async () => {
    if (blobs.length === 0) return;
    setLoading(true);

    const formData = new FormData();
    blobs.forEach((blob, index) => {
      formData.append('files', blob, `page_${index + 1}.png`);
    });

    try {
      const response = await axios.post('http://localhost:8000/generate-pdf', formData, {
        responseType: 'blob'
      });
      
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = "MagicScan_Document.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("PDF Generation failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      
      {view === 'camera' && (
        <div className="flex flex-col items-center">
          <h2 className="text-xl font-bold mb-6">Capture Document</h2>
          <div className="relative rounded-3xl overflow-hidden border-4 border-slate-800 shadow-2xl max-h-[75vh]">
            <Webcam 
              ref={webcamRef} 
              screenshotFormat="image/jpeg"
              videoConstraints={{
                width: 480,
                height: 640,
                facingMode: "environment"
              }}
              className="w-full max-w-md h-auto"
            />
            <div className="absolute inset-x-0 h-1 bg-emerald-400 animate-laser shadow-[0_0_15px_#34d399]" />
          </div>
          <button onClick={handleCapture} className="mt-8 bg-white text-black p-6 rounded-full hover:scale-105 transition active:scale-95 shadow-xl">
            <Camera size={32} />
          </button>
        </div>
      )}

      {view === 'processing' && (
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <Loader2 className="animate-spin text-emerald-400" size={48} />
          <p className="mt-6 text-lg text-emerald-400 animate-pulse">Auto-scanning document...</p>
          <p className="mt-2 text-sm text-slate-400">Detecting edges, straightening & enhancing</p>
        </div>
      )}

      {view === 'crop' && (
        <div className="flex flex-col items-center">
          <h2 className="text-xl font-bold mb-2">Manual Adjustment</h2>
          <p className="text-sm text-slate-400 mb-4">
            Adjust the corners and rotation to fine-tune the scan.
          </p>
          <ManualCrop 
            imageSrc={tempImage} 
            onConfirm={handleCropConfirm} 
            loading={loading}
            initialCorners={detectedCorners}
            initialDeskewAngle={0}
          />
          <button 
            onClick={cancelEdit}
            className="mt-3 text-slate-400 hover:text-white text-sm underline transition"
          >
            Cancel and go back to gallery
          </button>
          {loading && <p className="mt-4 text-emerald-400 animate-pulse">Applying Magic Color Pro Filter...</p>}
        </div>
      )}

      {view === 'gallery' && (
        <div className="flex flex-col items-center w-full max-w-4xl mx-auto">
          <h2 className="text-xl font-bold mb-8 text-emerald-400 flex items-center gap-2">
            <FileText /> Document Gallery ({pages.length} Pages)
          </h2>
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-6 mb-20 w-full">
            {pages.map((p, i) => (
              <div key={i} className="group relative bg-white rounded-xl overflow-hidden shadow-2xl border border-slate-800 transition hover:border-emerald-500">
                <img src={p} className="w-full aspect-[3/4] object-contain" />
                <button 
                  onClick={() => startEdit(i)}
                  className="absolute top-2 left-2 bg-blue-500 text-white p-2 rounded-lg opacity-0 group-hover:opacity-100 transition shadow-lg"
                  title="Re-adjust manually"
                >
                  <Pencil size={18} />
                </button>
                <button 
                  onClick={() => deletePage(i)}
                  className="absolute top-2 right-2 bg-red-500 text-white p-2 rounded-lg opacity-0 group-hover:opacity-100 transition shadow-lg"
                >
                  <Trash2 size={18} />
                </button>
                <div className="absolute bottom-0 inset-x-0 bg-slate-900/80 py-1 text-center text-[10px] font-mono">
                  PAGE {i + 1}
                </div>
              </div>
            ))}
            
            <button 
              onClick={() => setView('camera')}
              className="aspect-[3/4] border-2 border-dashed border-slate-700 rounded-xl flex flex-col items-center justify-center text-slate-500 hover:text-emerald-400 hover:border-emerald-400 transition bg-slate-900/50"
            >
              <Plus size={32} />
              <span className="text-sm mt-2 font-bold">Add Page</span>
            </button>
          </div>

          <div className="fixed bottom-10 flex gap-4 bg-slate-900/90 p-4 rounded-3xl backdrop-blur-md border border-slate-800 shadow-2xl z-50">
            <button 
              onClick={downloadPdf}
              disabled={loading || pages.length === 0}
              className="bg-emerald-500 text-slate-950 px-10 py-4 rounded-2xl font-black flex items-center gap-3 hover:bg-emerald-400 transition active:scale-95 disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" /> : <Download size={24} />}
              DOWNLOAD PDF
            </button>
          </div>
        </div>
      )}
    </main>
  );
}