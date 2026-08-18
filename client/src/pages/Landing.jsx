import { Link } from 'react-router-dom';

const STEPS = [
  { k: '01', t: 'Object recognition', d: 'COCO-SSD runs on the video stream inside this tab and boxes 80 everyday object classes with live confidence.' },
  { k: '02', t: 'Face enrolment', d: 'Three quality-checked captures become one 128-number template. The photographs are discarded immediately.' },
  { k: '03', t: 'Recognition and verification', d: 'The live template is compared on the server against the enrolled one. Below threshold it says unknown, it never guesses.' },
  { k: '04', t: 'Simulated unlock', d: 'Your face or your PIN unlocks this web application. It does not touch your phone, your laptop or any device lock.' },
];

export function Landing() {
  return (
    <main className="page landing">
      <section className="hero">
        <p className="eyebrow">In-browser computer vision</p>
        <h1>See objects. Recognise faces.<br />Unlock the app.</h1>
        <p className="lede">
          Two vision pipelines running entirely on this device. Object detection never leaves the tab.
          Face recognition sends one 128-number template, never an image, never a frame.
        </p>
        <div className="row">
          <Link className="btn primary" to="/register">Create an account</Link>
          <Link className="btn ghost" to="/unlock">I am already enrolled</Link>
        </div>
        <p className="fineprint">
          This is a simulated lock screen for this web application only. It cannot and does not
          unlock a phone, bypass Face ID, or change any device passcode.
        </p>
      </section>

      <section className="steps">
        {STEPS.map((step) => (
          <article key={step.k} className="step">
            <span className="step-k">{step.k}</span>
            <h3>{step.t}</h3>
            <p>{step.d}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
