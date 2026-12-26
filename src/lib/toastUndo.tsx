import toast from 'react-hot-toast'

/** "Saved · Undo": for changes that are easy to put back. */
export function toastUndo(message: string, undo: () => void) {
  toast.success(
    (t) => (
      <span className="flex items-center gap-1">
        {message}
        <button
          type="button"
          onClick={() => {
            toast.dismiss(t.id)
            undo()
          }}
          className="-my-2 -mr-3 h-11 px-3 text-[13.5px] font-bold text-[var(--dare)]"
        >
          Undo
        </button>
      </span>
    ),
    { duration: 5000 },
  )
}
