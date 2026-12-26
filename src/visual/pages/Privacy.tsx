import Link from "next/link";
import { Ready } from "@/visual/components/Ready";
import { SITE, VISITS } from "@/visual/lib/site";

export function PrivacyPage() {
  return (
    <article className="prose">
      <Ready />
      <h1>Privacy</h1>
      <p className="lead">
        Your files and text are processed on your device.{" "}
        {VISITS.on ? "There is no account, no cookies and no advertising." : "There is no account and no tracking."}
      </p>
      <h2>When something leaves your device</h2>
      <p>What you put into a tool is not uploaded, with these exceptions, which you choose:</p>
      <ul>
        <li>
          <b>AI chat, summarize and translate</b> send your text to the model server that you connect. You are asked first.
        </li>
        <li>
          <b>Online voices</b> in Text to speech send the text to the company that provides the voice. They are off until you turn them on.
        </li>
      </ul>
      <h2>What is kept in this browser</h2>
      <ul>
        <li>Your settings, home page layout and pinned tools.</li>
        <li>History of what you ran, never what you put in. Sensitive tools are left out, and you can turn it off.</li>
        <li>Presets, and work you save in tools such as notes, boards and flashcards.</li>
        <li>AI connections, including any key you enter. They are left out of exported backups.</li>
        <li>A copy of pages you have opened, so that they work without a connection.</li>
      </ul>
      <p>
        You can export it or erase all of it in <Link href="/settings#data">Settings</Link>.
      </p>
      {VISITS.on ? (
        <>
          <h2>Visit statistics</h2>
          <p>
            The site sets no cookies and runs no advertising. It counts visits anonymously with Wakeline, which its author runs. For each page it
            records the address without anything after ? or #, the site that referred you, any campaign label in the link, your country, your kind of
            device, browser and system, how long the page was on screen, how far you scrolled, how fast it loaded, and the site an outside link led
            to. It does not read what you type, your files or their names.
          </p>
          <p>
            Your IP address is not stored. It is used to make a code for the day, with a random key that is deleted within two days, so visits on
            different days cannot be linked. Single visits are deleted after 30 days and totals are kept. Cloudflare processes this data. If your
            browser sends Do Not Track or Global Privacy Control, you are not counted.
          </p>
        </>
      ) : (
        <>
          <h2>Cookies and analytics</h2>
          <p>The site sets no cookies and runs no analytics or advertising scripts.</p>
        </>
      )}
      <h2>The web host</h2>
      <p>
        The site is served by {SITE.host.name}. Like any web host, it receives your IP address and the addresses of the pages your browser asks
        for. See{" "}
        <a href={SITE.host.privacy} rel="noreferrer">
          {SITE.host.name}’s privacy policy
        </a>
        . Settings in a shared link come after a # in the address, which browsers do not send to the host.
      </p>
      <h2>Contact</h2>
      <p>
        Questions about privacy go to <a href={`mailto:${SITE.contact}`}>{SITE.contact}</a>.
      </p>
    </article>
  );
}
