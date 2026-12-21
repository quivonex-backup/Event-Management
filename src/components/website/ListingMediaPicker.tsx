import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MediaItem } from "../../api/platform";
import "./listing-media.css";

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const source = URL.createObjectURL(file);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [file]);
  if (!url) return null;
  return file.type === "video/mp4"
    ? <video controls playsInline preload="metadata" src={url} aria-label={file.name} />
    : <img src={url} alt={file.name} />;
}

const fileKey = (file: File) => [file.name, file.lastModified, file.size].join(":");

export default function ListingMediaPicker({ saved, files, change, busy, progress }: {
  saved: MediaItem[];
  files: File[];
  change: (files: File[]) => void;
  busy: boolean;
  progress: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const videos = saved.filter(item => item.media_type === "VIDEO").length + files.filter(file => file.type === "video/mp4").length;
  const photos = saved.length + files.length - videos;
  const firstPhoto = files.find(file => file.type.startsWith("image/"));
  const hasCover = saved.some(item => item.is_cover);

  function add(selection: FileList) {
    if (busy) return;
    const next = [...files];
    let photoCount = photos, videoCount = videos;
    const warnings: string[] = [];
    for (const file of Array.from(selection)) {
      const video = file.type === "video/mp4";
      const max = video ? 50 : 5;
      if (!video && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        warnings.push(file.name + " is not a supported format.");
      } else if (!file.size || file.size > max * 1024 * 1024) {
        warnings.push(file.name + " must be a non-empty file up to " + max + " MB.");
      } else if (next.some(other => fileKey(other) === fileKey(file))) {
        warnings.push(file.name + " is already selected.");
      } else if (video ? videoCount >= 2 : photoCount >= 10) {
        warnings.push(file.name + " exceeds the " + (video ? "2 video" : "10 photo") + " limit.");
      } else {
        next.push(file);
        if (video) videoCount++; else photoCount++;
      }
    }
    setErrors(warnings);
    change(next);
  }

  return (
    <section className="listing-picker" aria-label="Business photos and videos">
      <div className="listing-picker-title">
        <h3>Photos &amp; videos</h3>
        <small aria-live="polite">{photos}/10 photos · {videos}/2 videos</small>
      </div>
      <p>Add at least one photo for approval. You can save a draft without photos.</p>
      <div className="listing-drop" data-dragging={dragging}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); add(event.dataTransfer.files); }}>
        <input ref={input} type="file" multiple hidden accept="image/jpeg,image/png,image/webp,video/mp4"
          onChange={event => {
            if (event.target.files) add(event.target.files);
            event.target.value = "";
          }} />
        <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => input.current?.click()}>
          + Add photos or videos
        </button>
        <span>or drag and drop files here</span>
        <small>JPG, PNG or WebP up to 5 MB each · MP4 up to 50 MB each</small>
      </div>
      {errors.length > 0 && <div className="alert alert-error" role="alert">{errors.map((error,i) => <div key={i}>{error}</div>)}</div>}
      {files.length > 0 && <>
        <strong>Ready to upload on save</strong>
        <div
          className="listing-previews"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "0.75rem",
          }}
        >
          {files.slice(0, 2).map((file, index) => {
            const extraCount = index === 1 && files.length > 2 ? files.length - 2 : 0;
            return (
              <article key={fileKey(file)} style={{ position: "relative" }}>
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={`Preview ${file.name}`}
                  onClick={() => setLightboxIndex(index)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setLightboxIndex(index); } }}
                  style={{ position: "relative", cursor: "pointer" }}
                >
                  <Preview file={file} />
                  {extraCount > 0 && (
                    <div
                      aria-label={`${extraCount} more files`}
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "rgba(15, 23, 42, 0.62)",
                        color: "#fff",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "1.5rem",
                        fontWeight: 700,
                        borderRadius: "8px",
                        pointerEvents: "none",
                      }}
                    >
                      +{extraCount}
                    </div>
                  )}
                </div>
                <small>{file.name}</small>
                <div>
                  {!hasCover && file === firstPhoto && <span className="badge">Cover</span>}
                  {!hasCover && file !== firstPhoto && file.type.startsWith("image/") &&
                    <button type="button" disabled={busy} onClick={() => change([file, ...files.filter(other => other !== file)])}>Set cover</button>}
                  <button type="button" disabled={busy} aria-label={"Remove " + file.name}
                    onClick={() => { setErrors([]); change(files.filter(other => other !== file)); }}>Remove</button>
                </div>
              </article>
            );
          })}
        </div>
      </>}
      {progress && <p role="status">{progress}</p>}
      {saved.length > 0 && <strong>Uploaded files</strong>}
      {lightboxIndex !== null && files[lightboxIndex] && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          onClick={() => setLightboxIndex(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.88)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              maxWidth: "92vw",
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.75rem",
            }}
          >
            <div
              className="listing-lightbox-media"
              style={{
                maxWidth: "92vw",
                maxHeight: "calc(92vh - 3.5rem)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <style>{`
                .listing-lightbox-media img,
                .listing-lightbox-media video {
                  max-width: 92vw;
                  max-height: calc(92vh - 3.5rem);
                  width: auto;
                  height: auto;
                  object-fit: contain;
                  border-radius: 10px;
                }
              `}</style>
              <Preview file={files[lightboxIndex]} />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", color: "#fff" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={lightboxIndex <= 0}
                onClick={() => setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
              >
                ← Prev
              </button>
              <span className="ek-small">
                {lightboxIndex + 1} / {files.length} · {files[lightboxIndex].name}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={lightboxIndex >= files.length - 1}
                onClick={() => setLightboxIndex((i) => (i !== null && i < files.length - 1 ? i + 1 : i))}
              >
                Next →
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setLightboxIndex(null)}
              >
                Close ✕
              </button>
            </div>
          </div>
        </div>
      , document.body)}
    </section>
  );
}
