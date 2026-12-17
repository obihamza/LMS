import { Photo } from './Architecture.jsx'

/** The one thing to do first: why, what, when, and the button that opens it. Used by each role's first page. */
export function FocusCard({ reason, title, note, when, code, photo, next, children }) {
  return (
    <section className="focus" aria-labelledby="focus-title">
      <div className="focus-body">
        <p className="focus-reason">{reason}</p>
        <h2 id="focus-title">{title}</h2>
        {note && <p className="muted">{note}</p>}
        {when && <p className="focus-when">{when[0]} <strong>{when[1]}</strong> <span className="muted">{when[2]}</span></p>}
        <div className="row">{children}</div>
        {next && <p className="focus-next">{next}</p>}
      </div>
      <Photo code={code} name={photo} eager />
    </section>
  )
}
