import { useEffect, useRef, useState } from "react";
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
        <div className="listing-previews">
          {files.map(file => (
            <article key={fileKey(file)}>
              <Preview file={file} />
              <small>{file.name}</small>
              <div>
                {!hasCover && file === firstPhoto && <span className="badge">Cover</span>}
                {!hasCover && file !== firstPhoto && file.type.startsWith("image/") &&
                  <button type="button" disabled={busy} onClick={() => change([file, ...files.filter(other => other !== file)])}>Set cover</button>}
                <button type="button" disabled={busy} aria-label={"Remove " + file.name}
                  onClick={() => { setErrors([]); change(files.filter(other => other !== file)); }}>Remove</button>
              </div>
            </article>
          ))}
        </div>
      </>}
      {progress && <p role="status">{progress}</p>}
      {saved.length > 0 && <strong>Uploaded files</strong>}
    </section>
  );
}
