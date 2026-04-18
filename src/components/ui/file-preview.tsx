"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FileIcon, X } from "lucide-react";
import * as React from "react";

interface FilePreviewProps {
  file: File;
  onRemove?: () => void;
}

export const FilePreview = React.forwardRef<HTMLDivElement, FilePreviewProps>(
  (props, ref) => {
    if (props.file.type.startsWith("image/"))
      return <ImageFilePreview {...props} ref={ref} />;
    if (
      props.file.type.startsWith("text/") ||
      props.file.name.endsWith(".txt") ||
      props.file.name.endsWith(".md")
    ) {
      return <TextFilePreview {...props} ref={ref} />;
    }
    return <GenericFilePreview {...props} ref={ref} />;
  },
);
FilePreview.displayName = "FilePreview";

const RemoveButton = ({ onRemove }: { onRemove?: () => void }) =>
  onRemove ? (
    <button
      className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center border bg-background"
      type="button"
      onClick={onRemove}
      aria-label="Remove attachment"
    >
      <X className="h-2.5 w-2.5" />
    </button>
  ) : null;

const ImageFilePreview = React.forwardRef<HTMLDivElement, FilePreviewProps>(
  ({ file, onRemove }, ref) => {
    const imgEl = (
      // biome-ignore lint/performance/noImgElement: blob URL from File object, next/image doesn't support this
      <img
        alt={`Attachment ${file.name}`}
        className="grid h-10 w-10 shrink-0 place-items-center border bg-muted object-cover"
        src={URL.createObjectURL(file)}
      />
    );
    return (
      <motion.div
        ref={ref}
        className="relative flex max-w-[200px] border p-1.5 pr-2 text-xs"
        layout
        initial={{ opacity: 0, y: "100%" }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: "100%" }}
      >
        <div className="flex w-full items-center space-x-2">
          {imgEl}
          <span className="w-full truncate text-muted-foreground">
            {file.name}
          </span>
        </div>
        <RemoveButton onRemove={onRemove} />
      </motion.div>
    );
  },
);
ImageFilePreview.displayName = "ImageFilePreview";

const TextFilePreview = React.forwardRef<HTMLDivElement, FilePreviewProps>(
  ({ file, onRemove }, ref) => {
    const [preview, setPreview] = React.useState<string>("");

    React.useEffect(() => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        setPreview(text.slice(0, 50) + (text.length > 50 ? "..." : ""));
      };
      reader.readAsText(file);
    }, [file]);

    return (
      <motion.div
        ref={ref}
        className="relative flex max-w-[200px] border p-1.5 pr-2 text-xs"
        layout
        initial={{ opacity: 0, y: "100%" }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: "100%" }}
      >
        <div className="flex w-full items-center space-x-2">
          <div className="grid h-10 w-10 shrink-0 place-items-center border bg-muted p-0.5">
            <div className="h-full w-full overflow-hidden text-[6px] leading-none text-muted-foreground">
              {preview || "Loading..."}
            </div>
          </div>
          <span className="w-full truncate text-muted-foreground">
            {file.name}
          </span>
        </div>
        <RemoveButton onRemove={onRemove} />
      </motion.div>
    );
  },
);
TextFilePreview.displayName = "TextFilePreview";

const GenericFilePreview = React.forwardRef<HTMLDivElement, FilePreviewProps>(
  ({ file, onRemove }, ref) => (
    <motion.div
      ref={ref}
      className="relative flex max-w-[200px] border p-1.5 pr-2 text-xs"
      layout
      initial={{ opacity: 0, y: "100%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: "100%" }}
    >
      <div className="flex w-full items-center space-x-2">
        <div className="grid h-10 w-10 shrink-0 place-items-center border bg-muted">
          <FileIcon className="h-6 w-6 text-foreground" />
        </div>
        <span className="w-full truncate text-muted-foreground">
          {file.name}
        </span>
      </div>
      <RemoveButton onRemove={onRemove} />
    </motion.div>
  ),
);
GenericFilePreview.displayName = "GenericFilePreview";

export { AnimatePresence };
