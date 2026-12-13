const NOTES = [
  "Every piece is one of one: once it is sold, it is gone",
  "Pay by card, Apple Pay, Google Pay or PayPal",
  "Hoodies, tees, jackets and pants from every brand",
  "Placing an order reserves your pieces while you pay",
];

export function Ticker() {
  return (
    <div role="region" aria-label="Store notes" className="overflow-hidden whitespace-nowrap bg-brown text-sm text-onbrown">
      <div tabIndex={0} className="ticker-track inline-flex gap-12 py-2.5">
        {[...NOTES, ...NOTES].map((note, index) => (
          <span key={index} aria-hidden={index >= NOTES.length || undefined} className="after:ml-12 after:opacity-60 after:content-['✦']">
            {note}
          </span>
        ))}
      </div>
    </div>
  );
}
