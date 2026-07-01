import { Icons } from "@qumra/shared/components/custom/Icons";
import { Modal } from "@qumra/shared/components/custom/Modal";
import { LocationsList } from "@qumra/shared/pages/location-picker/_components/LocationsList";
import { useAuth } from "@qumra/shared/lib/stores/auth";

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
}

export function LocationModal({ open, onClose }: LocationModalProps) {
  const locationId = useAuth((s) => s.locationId);
  const setLocation = useAuth((s) => s.setLocation);

  return (
    <Modal open={open} onClose={onClose} width={460}>
      <div className="border-border flex items-center gap-2.5 border-b px-4 pt-4 pb-3">
        <span className="bg-primary/10 text-primary grid size-9 place-items-center rounded-lg">
          <Icons.MapPin size={18} />
        </span>
        <div className="flex-1">
          <div className="text-foreground text-sm font-semibold">تغيير الموقع</div>
          <div className="text-muted-foreground text-[11px]">
            اختر الموقع اللي عايز تشتغل منه
          </div>
        </div>
        <button
          onClick={onClose}
          className="focus-ring text-muted-foreground hover:bg-accent grid size-[30px] place-items-center rounded-lg"
        >
          <Icons.Close size={16} />
        </button>
      </div>

      <div className="flex max-h-[70vh] flex-col">
        <LocationsList
          selectedId={locationId}
          onSelect={(loc) => {
            setLocation(loc._id);
            onClose();
          }}
        />
      </div>
    </Modal>
  );
}
