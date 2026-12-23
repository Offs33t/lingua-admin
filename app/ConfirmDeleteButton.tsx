"use client";

import { useRef, useState } from "react";
import ConfirmDialog from "./components/ConfirmDialog";

export default function ConfirmDeleteButton({
  label,
  confirmMessage,
  className,
}: {
  label: string;
  confirmMessage: string;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={className}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {label}
      </button>

      <ConfirmDialog
        open={open}
        title="تأكيد الحذف"
        message={confirmMessage}
        confirmLabel={label}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          const form = btnRef.current?.closest("form");
          form?.requestSubmit();
        }}
      />
    </>
  );
}
