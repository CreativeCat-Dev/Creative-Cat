import { ContactArt } from "./contact-art";
import { ContactForm } from "./contact-form";
import "./contact.css";

export function ContactPage() {
  return (
    <main data-contact-page data-header-surface="inherit" className="w-full flex-1">
      <section data-contact-hero>
        <div data-contact-hero-copy>
          <p data-contact-eyebrow>
            <span aria-hidden data-contact-square />
            Get in touch
          </p>
          <h1 data-contact-h1>
            Make something happen<span data-contact-dot aria-hidden>.</span>
          </h1>
          <div data-contact-lede>
            <span aria-hidden data-contact-rule />
            <p>
              Have an idea, a challenge or a bold vision?
              <br />
              Let&rsquo;s turn it into a meaningful experience together.
            </p>
          </div>
        </div>
        <div data-contact-art>
          <ContactArt />
        </div>
      </section>
      <ContactForm />
    </main>
  );
}
