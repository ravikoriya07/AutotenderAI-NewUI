import { useEffect, useState } from "react";
import { toast } from "@/shared/toast";
import { getSources, storeSources } from "../../shared/sourceStore";
export function ProjectDrawings({
  id,
  editable,
}: {
  id: string;
  editable: boolean;
}) {
  const [files, setFiles] = useState<File[]>([]),
    [index, setIndex] = useState(0),
    [url, setUrl] = useState(""),
    [message, setMessage] = useState("");
  const drawing = (f: File) => /\.(png|jpg|jpeg|webp|pdf)$/i.test(f.name);
  useEffect(() => {
    let live = true;
    getSources(id)
      .then((all) => {
        if (live) setFiles(all.filter(drawing));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  useEffect(() => {
    const next = files[index] ? URL.createObjectURL(files[index]) : "";
    setUrl(next);
    return () => {
      if (next) URL.revokeObjectURL(next);
    };
  }, [files, index]);
  return (
    <div className="my-4 space-y-3">
      {editable && (
        <label className="block text-xs font-semibold">
          Add project drawing
          <input
            className="field mt-1"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!drawing(file) || file.size > 24 * 1024 * 1024) {
                setMessage("Choose a PDF or image up to 24 MB.");
                return;
              }
              try {
                const all = await getSources(id);
                const next = [...all.filter((f) => f.name !== file.name), file];
                await storeSources(id, next);
                const list = next.filter(drawing);
                setFiles(list);
                setIndex(list.length - 1);
                setMessage("");
                toast.success(
                  "Drawing saved for this project's takeoff and assistant.",
                );
              } catch {
                setMessage("");
                toast.error("Drawing could not be saved.");
              }
            }}
          />
        </label>
      )}
      {files.length > 0 && (
        <>
          <label className="text-xs">
            Drawing
            <select
              className="field"
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
            >
              {files.map((f, i) => (
                <option key={i} value={i}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          {url &&
            (/\.pdf$/i.test(files[index]?.name) ? (
              <object
                aria-label="Project drawing"
                data={url}
                type="application/pdf"
                className="h-96 w-full"
              >
                <a href={url} target="_blank" rel="noreferrer">
                  Open drawing
                </a>
              </object>
            ) : (
              <img
                className="max-h-96 w-full object-contain"
                src={url}
                alt={files[index]?.name}
              />
            ))}
        </>
      )}
      {/* Only the file check; save results are toasts. */}
      <span role="alert" className="text-xs">
        {message}
      </span>
    </div>
  );
}
