/** État vide ou erreur, avec une action facultative. */
const StateMessage = ({ title, text, actionLabel, onAction }) => (
  <div role="status" className="flex flex-col items-center justify-center text-center py-24 px-6">
    <h2 className="text-2xl font-semibold mb-2">{title}</h2>
    {text && <p className="text-muted-foreground max-w-md">{text}</p>}
    {onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-6 px-6 py-3 text-sm bg-primary rounded-md font-medium cursor-pointer hover:opacity-90 transition"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export default StateMessage;
