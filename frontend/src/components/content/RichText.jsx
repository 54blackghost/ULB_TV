import Markdown from "react-markdown";

/** Rendu Markdown sans HTML brut : le texte saisi ne peut pas injecter de script. */
export default function RichText({ children }) {
  return (
    <div className="prose-ulb">
      <Markdown components={{ a: (props) => <a {...props} target="_blank" rel="noopener noreferrer" /> }}>
        {children}
      </Markdown>
    </div>
  );
}
