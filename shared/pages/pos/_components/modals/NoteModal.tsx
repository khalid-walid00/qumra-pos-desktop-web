import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Icons } from "@qumra/shared/components/custom/Icons";
import { Btn } from "@qumra/shared/components/custom/Btn";
import { Modal } from "@qumra/shared/components/custom/Modal";

interface NoteModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (text: string) => void;
  current: string;
}

export function NoteModal({ open, onClose, onSave, current }: NoteModalProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(current || "");

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (open) setText(current || "");
  }, [open, current]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <Modal open={open} onClose={onClose} width={420}>
      <div className="p-5 sm:p-6">
        <div className="mb-3.5 flex items-center gap-2.5">
          <Icons.Note size={22} className="text-primary" />
          <div className="text-foreground text-base font-semibold">
            {t("pos.note.title")}
          </div>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder={t("pos.note.placeholder")}
          className="focus-ring border-border bg-card text-foreground placeholder:text-muted-foreground w-full resize-y rounded-xl border p-3.5 text-sm outline-none"
        />
        <div className="mt-4 flex gap-2.5">
          <Btn
            variant="default"
            full
            onClick={() => {
              onSave("");
              onClose();
            }}
          >
            {t("pos.note.remove")}
          </Btn>
          <Btn
            variant="primary"
            full
            onClick={() => {
              onSave(text);
              onClose();
            }}
          >
            {t("common.save")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}
