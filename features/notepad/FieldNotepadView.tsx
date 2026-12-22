import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Project } from '../../types';
import {
  createNotepadEntry,
  extractFieldTags,
  findLinkedProjectItems,
  deleteMediaBlob,
  formatMediaSize,
  loadMediaBlob,
  loadNotepadEntries,
  NotepadAttachment,
  NotepadEntry,
  NotepadMediaKind,
  saveMediaBlob,
  saveNotepadEntries,
} from '../../utils/notepadStore';
import {
  Camera,
  Video,
  Mic,
  Square,
  Plus,
  Search,
  Trash2,
  FileText,
  X,
  Image as ImageIcon,
  Film,
  Volume2,
  MapPin,
  Clock,
  Pencil,
  Check,
  StickyNote,
} from 'lucide-react';

interface FieldNotepadViewProps {
  projects?: Project[];
  activeProject?: Project | null;
  scopedProjectId?: string;
  compact?: boolean;
}

const FieldNotepadView: React.FC<FieldNotepadViewProps> = ({
  projects = [],
  activeProject = null,
  scopedProjectId,
  compact = false,
}) => {
  const [entries, setEntries] = useState<NotepadEntry[]>(() => loadNotepadEntries());
  const [search, setSearch] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'text' | NotepadMediaKind>('all');

  // Composer state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [areaTag, setAreaTag] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<NotepadAttachment[]>([]);
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});
  const blobUrlsRef = useRef<Record<string, string>>({});
  const isMountedRef = useRef(true);
  const [lightboxUrl, setLightboxUrl] = useState<{ url: string; name: string } | null>(null);

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const speechRecRef = useRef<any>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);

  const targetProjectId = scopedProjectId || activeProject?.id;

  // Persist entries metadata whenever changed
  useEffect(() => {
    saveNotepadEntries(entries);
  }, [entries]);

  const revokeAttachmentUrls = (ids: string[]) => {
    if (ids.length === 0) return;
    let changed = false;
    const next = { ...blobUrlsRef.current };
    for (const id of ids) {
      if (next[id]) {
        URL.revokeObjectURL(next[id]);
        delete next[id];
        changed = true;
      }
    }
    if (changed) {
      blobUrlsRef.current = next;
      if (isMountedRef.current) setBlobUrls(next);
    }
  };

  // Hydrate Object URLs for all visible attachments
  useEffect(() => {
    let cancelled = false;
    const allAtts = [
      ...pendingAttachments,
      ...entries.flatMap((e) => e.attachments || []),
    ];
    const missing = allAtts.filter((a) => !blobUrlsRef.current[a.id]);
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (att) => {
        const blob = await loadMediaBlob(att.id);
        if (!blob) return null;
        return { id: att.id, url: URL.createObjectURL(blob) };
      })
    ).then((loaded) => {
      if (cancelled || !isMountedRef.current) {
        for (const item of loaded) {
          if (item) URL.revokeObjectURL(item.url);
        }
        return;
      }
      const patch: Record<string, string> = {};
      for (const item of loaded) {
        if (!item) continue;
        if (blobUrlsRef.current[item.id]) {
          URL.revokeObjectURL(item.url);
        } else {
          patch[item.id] = item.url;
        }
      }
      if (Object.keys(patch).length > 0) {
        blobUrlsRef.current = { ...blobUrlsRef.current, ...patch };
        setBlobUrls(blobUrlsRef.current);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [entries, pendingAttachments]);

  // Cleanup recorder, speech recognition, and Object URLs on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (speechRecRef.current) {
        try { speechRecRef.current.stop(); } catch {}
        speechRecRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      (Object.values(blobUrlsRef.current) as string[]).forEach((url) => URL.revokeObjectURL(url));
      blobUrlsRef.current = {};
    };
  }, []);

  const attachFile = async (file: File, kind: NotepadMediaKind, durationSec?: number) => {
    setMediaError(null);
    const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const saved = await saveMediaBlob(id, file);
    if (!saved) {
      setMediaError('Offline media storage unavailable in this browser context.');
      return;
    }
    if (!isMountedRef.current) return;
    const url = URL.createObjectURL(file);
    blobUrlsRef.current = { ...blobUrlsRef.current, [id]: url };
    setBlobUrls(blobUrlsRef.current);
    const att: NotepadAttachment = {
      id,
      kind,
      name: file.name || `${kind}-${new Date().toLocaleTimeString()}`,
      mimeType: file.type || (kind === 'photo' ? 'image/jpeg' : kind === 'video' ? 'video/mp4' : 'audio/webm'),
      sizeBytes: file.size,
      durationSec,
      createdAt: Date.now(),
    };
    setPendingAttachments((prev) => [...prev, att]);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>, kind: NotepadMediaKind) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    for (let i = 0; i < files.length; i++) {
      await attachFile(files[i], kind);
    }
    e.target.value = '';
  };


  const toggleDictation = () => {
    if (isDictating && speechRecRef.current) {
      try { speechRecRef.current.stop(); } catch {}
      setIsDictating(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMediaError('Voice-to-text is not available in this browser — use Voice Memo or type directly.');
      return;
    }
    setMediaError(null);
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setBody((prev) => (prev ? `${prev.trimEnd()} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setIsDictating(false);
      setMediaError('Voice dictation failed. Check mic permission and try again.');
    };
    rec.onend = () => setIsDictating(false);
    speechRecRef.current = rec;
    try {
      setIsDictating(true);
      rec.start();
    } catch {
      setIsDictating(false);
    }
  };

  const startAudioRecording = async () => {
    setMediaError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMediaError('Live mic recording is unavailable here — use the audio file upload button instead.');
      audioFileInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordStartRef.current = Date.now();
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        if (!isMountedRef.current) return;
        setIsRecording(false);
        const durSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          const ext = (recorder.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
          const file = new File([blob], `voice-note-${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.${ext}`, {
            type: blob.type,
          });
          await attachFile(file, 'audio', durSec);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds(Math.round((Date.now() - recordStartRef.current) / 1000));
      }, 500);
    } catch {
      setMediaError('Microphone permission denied. You can still attach an audio file or write a note.');
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSaveNote = () => {
    if (!title.trim() && !body.trim() && pendingAttachments.length === 0) return;

    if (editingId) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === editingId
            ? {
                ...e,
                title: title.trim() || e.title || 'Field Note',
                body: body.trim(),
                areaTag: areaTag.trim() || undefined,
                updatedAt: Date.now(),
                attachments: [...(e.attachments || []), ...pendingAttachments],
              }
            : e
        )
      );
      setEditingId(null);
    } else {
      const entry = createNotepadEntry({
        title: title.trim() || (pendingAttachments.length > 0 ? `Media Note (${pendingAttachments.length})` : 'Field Note'),
        body,
        areaTag,
        projectId: targetProjectId,
        attachments: pendingAttachments,
      });
      setEntries((prev) => [entry, ...prev]);
    }

    setTitle('');
    setBody('');
    setAreaTag('');
    setPendingAttachments([]);
  };

  const handleDeleteEntry = async (entry: NotepadEntry) => {
    const attIds = (entry.attachments || []).map((a) => a.id);
    revokeAttachmentUrls(attIds);
    for (const att of entry.attachments || []) {
      await deleteMediaBlob(att.id);
    }
    setEntries((prev) => prev.filter((e) => e.id !== entry.id));
    if (editingId === entry.id) {
      setEditingId(null);
      setTitle('');
      setBody('');
      setAreaTag('');
      setPendingAttachments([]);
    }
  };

  const handleRemovePendingAttachment = async (attId: string) => {
    revokeAttachmentUrls([attId]);
    await deleteMediaBlob(attId);
    setPendingAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  const discardPendingAttachments = async () => {
    if (pendingAttachments.length === 0) return;
    const ids = pendingAttachments.map((a) => a.id);
    revokeAttachmentUrls(ids);
    for (const id of ids) {
      await deleteMediaBlob(id);
    }
    setPendingAttachments([]);
  };

  const handleStartEdit = (entry: NotepadEntry) => {
    void discardPendingAttachments();
    setEditingId(entry.id);
    setTitle(entry.title);
    setBody(entry.body);
    setAreaTag(entry.areaTag || '');
  };

  const scopedEntries = useMemo(
    () => entries.filter((e) => !scopedProjectId || !e.projectId || e.projectId === scopedProjectId),
    [entries, scopedProjectId]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedEntries.filter((e) => {
      if (mediaFilter === 'text' && (e.attachments?.length || 0) > 0) return false;
      if (mediaFilter !== 'all' && mediaFilter !== 'text') {
        if (!(e.attachments || []).some((a) => a.kind === mediaFilter)) return false;
      }
      if (!q) return true;
      return [e.title, e.body, e.areaTag, ...(e.attachments || []).map((a) => a.name)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scopedEntries, mediaFilter, search]);

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className={`${compact ? 'space-y-4' : 'h-full overflow-y-auto p-4 sm:p-5 space-y-5 pb-10 bg-slate-950 text-white no-scrollbar'}`}>
      {/* Hidden native capture inputs */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => handleFilePick(e, 'photo')}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => handleFilePick(e, 'video')}
        className="hidden"
      />
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*"
        onChange={(e) => handleFilePick(e, 'audio')}
        className="hidden"
      />

      {/* Lightbox Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[260] bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-6 right-6 p-3 rounded-2xl bg-white/10 text-white"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl.url}
            alt={lightboxUrl.name}
            className="max-w-full max-h-[80vh] rounded-2xl border border-white/15 shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <p className="mt-3 text-xs font-bold text-slate-300">{lightboxUrl.name}</p>
        </div>
      )}

      {/* Composer Card */}
      <div className="bg-slate-900 rounded-2xl border border-white/10 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-600/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <StickyNote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-tight text-white">
                {editingId ? 'Edit Field Note' : 'Field Notepad'}
              </h3>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                Written Notes • Photos • Video • Audio Memos (Offline)
              </p>
            </div>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                void discardPendingAttachments();
                setEditingId(null);
                setTitle('');
                setBody('');
                setAreaTag('');
              }}
              className="px-2.5 py-1 rounded-xl bg-white/10 text-[11px] font-black uppercase text-slate-300"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title (e.g. Rack 4 Steam Header)"
            className="sm:col-span-2 bg-slate-800 border border-white/10 rounded-2xl px-4 py-3 text-xs font-bold text-white outline-none focus:ring-2 focus:ring-orange-500"
          />
          <input
            value={areaTag}
            onChange={(e) => setAreaTag(e.target.value)}
            placeholder="Area / Tag (optional)"
            className="bg-slate-800 border border-white/10 rounded-2xl px-4 py-3 text-xs font-bold text-white outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="Write field measurements, valve tag notes, scaffold access, or material callouts..."
          className="w-full bg-slate-800 border border-white/10 rounded-2xl p-4 text-xs font-semibold text-white outline-none focus:ring-2 focus:ring-orange-500 resize-y"
        />

        {/* Media Capture Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="py-3 px-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/10 flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-cyan-300 active:scale-95 transition-all"
          >
            <Camera className="w-4 h-4" />
            <span>Photo</span>
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="py-3 px-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-white/10 flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-indigo-300 active:scale-95 transition-all"
          >
            <Video className="w-4 h-4" />
            <span>Video</span>
          </button>
          <button
            type="button"
            onClick={toggleDictation}
            className={`min-h-[44px] py-2.5 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold active:scale-95 transition-all ${
              isDictating
                ? 'bg-emerald-600 border-emerald-400 text-white animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-emerald-300'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span className="uppercase">{isDictating ? 'Listening…' : 'Dictate'}</span>
          </button>
          <button
            type="button"
            onClick={isRecording ? stopAudioRecording : startAudioRecording}
            className={`py-3 px-2 rounded-2xl border flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-wider active:scale-95 transition-all ${
              isRecording
                ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                : 'bg-slate-800 hover:bg-slate-700 border-white/10 text-amber-300'
            }`}
          >
            {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
            <span>{isRecording ? `Stop ${formatTimer(recordSeconds)}` : 'Audio'}</span>
          </button>
        </div>

        {mediaError && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-300">
            {mediaError}
          </div>
        )}

        {/* Pending Attachments Preview */}
        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[11px] font-bold text-slate-200"
              >
                {att.kind === 'photo' && <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />}
                {att.kind === 'video' && <Film className="w-3.5 h-3.5 text-indigo-400" />}
                {att.kind === 'audio' && <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <span className="text-[11px] text-slate-400">{formatMediaSize(att.sizeBytes)}</span>
                <button
                  type="button"
                  onClick={() => handleRemovePendingAttachment(att.id)}
                  className="text-slate-400 hover:text-rose-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={handleSaveNote}
          disabled={!title.trim() && !body.trim() && pendingAttachments.length === 0}
          className="w-full py-3.5 rounded-2xl bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all"
        >
          {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{editingId ? 'Save Changes' : 'Save to Notepad'}</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes, tags, or media..."
            className="w-full bg-slate-900 border border-white/10 rounded-2xl pl-11 pr-4 py-3 text-xs font-bold text-white outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all', label: `All (${scopedEntries.length})` },
              { id: 'text', label: 'Written' },
              { id: 'photo', label: 'Photos' },
              { id: 'video', label: 'Video' },
              { id: 'audio', label: 'Audio' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setMediaFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider shrink-0 transition-all ${
                mediaFilter === f.id
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-900 border border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Notes List */}
      {filteredEntries.length === 0 ? (
        <div className="bg-slate-900/60 border border-white/5 rounded-3xl p-8 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs font-black uppercase tracking-widest text-slate-400">No field notes yet</p>
          <p className="text-[11px] font-semibold text-slate-500">
            Write a quick note, snap a photo, record a video clip, or save an audio voice memo above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const projName = projects.find((p) => p.id === entry.projectId)?.name;
            return (
              <div
                key={entry.id}
                className="bg-slate-900 rounded-2xl border border-white/10 p-4 sm:p-5 space-y-3 shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-black text-white truncate">{entry.title}</h4>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(entry.updatedAt).toLocaleString()}
                      </span>
                      {entry.areaTag && (
                        <span className="px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-300 flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5" />
                          {entry.areaTag}
                        </span>
                      )}
                      {projName && !scopedProjectId && (
                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300">
                          {projName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(entry)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300"
                      title="Edit note"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry)}
                      className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {(() => {
                  const tags = extractFieldTags(`${entry.title} ${entry.body} ${entry.areaTag || ''}`);
                  const linked = findLinkedProjectItems(entry, projects);
                  if (tags.length === 0 && linked.length === 0) return null;
                  return (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {tags.map((tag) => (
                        <span key={tag} className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-[11px] font-bold text-cyan-300">
                          #{tag}
                        </span>
                      ))}
                      {linked.map((lk) => (
                        <span key={lk.itemId} className="px-2 py-0.5 rounded-lg bg-orange-500/15 border border-orange-500/30 text-[11px] font-bold text-orange-300">
                          Linked: {lk.itemName}
                        </span>
                      ))}
                    </div>
                  );
                })()}
                {entry.body && (
                  <p className="text-xs font-semibold text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {entry.body}
                  </p>
                )}

                {(entry.attachments || []).length > 0 && (
                  <div className="space-y-2 pt-1">
                    {/* Photo Grid */}
                    {entry.attachments.some((a) => a.kind === 'photo') && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {entry.attachments
                          .filter((a) => a.kind === 'photo')
                          .map((att) => {
                            const url = blobUrls[att.id];
                            return url ? (
                              <button
                                key={att.id}
                                type="button"
                                onClick={() => setLightboxUrl({ url, name: att.name })}
                                className="relative aspect-square rounded-2xl overflow-hidden border border-white/10 bg-slate-950"
                              >
                                <img src={url} alt={att.name} className="w-full h-full object-cover" />
                              </button>
                            ) : (
                              <div key={att.id} className="aspect-square rounded-2xl bg-slate-800 flex items-center justify-center text-[11px] text-slate-400">
                                Loading photo...
                              </div>
                            );
                          })}
                      </div>
                    )}

                    {/* Video Clips */}
                    {entry.attachments
                      .filter((a) => a.kind === 'video')
                      .map((att) => {
                        const url = blobUrls[att.id];
                        return (
                          <div key={att.id} className="rounded-2xl overflow-hidden border border-white/10 bg-slate-950 p-2 space-y-1">
                            {url ? (
                              <video src={url} controls playsInline className="w-full max-h-64 rounded-xl bg-black" />
                            ) : (
                              <p className="text-[11px] text-slate-400 p-3">Loading video...</p>
                            )}
                            <p className="text-[11px] font-bold text-slate-400 px-1 truncate">
                              {att.name} • {formatMediaSize(att.sizeBytes)}
                            </p>
                          </div>
                        );
                      })}

                    {/* Audio Voice Notes */}
                    {entry.attachments
                      .filter((a) => a.kind === 'audio')
                      .map((att) => {
                        const url = blobUrls[att.id];
                        return (
                          <div key={att.id} className="rounded-2xl border border-amber-500/20 bg-slate-950/80 p-3 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-black uppercase text-amber-300">
                              <span className="flex items-center gap-1.5 truncate">
                                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                {att.name}
                              </span>
                              <span className="text-slate-400 shrink-0">
                                {att.durationSec ? `${formatTimer(att.durationSec)} • ` : ''}{formatMediaSize(att.sizeBytes)}
                              </span>
                            </div>
                            {url ? (
                              <audio src={url} controls className="w-full h-9" />
                            ) : (
                              <p className="text-[11px] text-slate-400">Loading audio...</p>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FieldNotepadView;
