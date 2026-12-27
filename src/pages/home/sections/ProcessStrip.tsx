export function ProcessStrip() {
  const desktopSteps = ["Strategy", "Design", "Development", "Launch", "Support"];
  const renderSequence = (key: string, closeLoop = false) => (
      <span className="process-strip-sequence" key={key}>
      {desktopSteps.map((step, index) => <span className="process-strip-item" key={step}><span>{step}</span>{(closeLoop || index < desktopSteps.length - 1) && <i className={index === desktopSteps.length - 1 && key.startsWith("desktop") ? "hm-loop-dash" : undefined}>—</i>}</span>)}
    </span>
  );
  return (
    <div className="process-strip"><div className="process-strip-label">
      <span className="process-strip-accessible">Strategy — Design — Development — Launch — Support</span>
      <div className="process-strip-track process-strip-track-desktop" aria-hidden="true">
        <div className="hm-marquee">{[0, 1, 2].map(index => renderSequence("desktop-" + index, true))}</div>
      </div>
      <div className="process-strip-track process-strip-track-mobile" aria-hidden="true">
        {[0, 1].map(index => renderSequence("mobile-" + index, true))}
      </div>
    </div><p>One connected team before, during and after launch</p></div>
  );
}
