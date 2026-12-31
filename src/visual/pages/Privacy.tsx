import Link from "next/link";
import { Ready } from "@/visual/components/Ready";
import { SITE } from "@/visual/lib/site";

export function PrivacyPage() {
  return (
    <article className="prose">
      <Ready />
      <h1>Privacy</h1>
      <p className="lead">Your files and text are processed on your device. There is no account, no cookie and no advertising.</p>
      <h2>When something leaves your device</h2>
      <p>What you put into a tool is not uploaded unless you share it. These are the only times the site reaches another one, each by your choice:</p>
      <ul>
        <li>
          <b>Sharing a document or board</b> sends your changes, encrypted on your device with a key that is only in the link, through this
          site’s server to the people who have that link. So that the link works when you are away, an encrypted copy of the document may be kept
          online until you stop sharing. The server cannot read either. It does see your IP address, when you are connected and how much is
          sent. The people you share with see the name you chose. Nothing connects until you share or open a
          shared link.
        </li>
        <li>
          <b>AI chat, summarize and translate</b> send your text to the model server that you connect. You are asked first.
        </li>
        <li>
          <b>Background remover (also inside the photo editor), image upscaler and speech to text</b> download a model from huggingface.co the first time, after you agree.
          Hugging Face receives your IP address and which model is asked for. Your pictures and recordings are not sent.
        </li>
        <li>
          <b>API client</b> sends each request, with the headers and secrets you wrote into it, to the address you typed, when you press Send or
          Connect. Nothing passes through this site’s servers.
        </li>
        <li>
          <b>Online voices</b> in Text to speech send the text to the company that provides the voice. They are off until you turn them on.
        </li>
      </ul>
      <h2>What is kept in this browser</h2>
      <ul>
        <li>Your settings, home page layout and pinned tools.</li>
        <li>History of what you ran, never what you put in. Sensitive tools are left out, and you can turn it off.</li>
        <li>Presets, and work you save in tools such as notes and flashcards.</li>
        <li>Your files: spreadsheets, presentations, LaTeX documents, API collections (with any tokens and passwords in them), databases, forms with their answers, password vaults (encrypted), code projects, books you add to the reader with your bookmarks and highlights, diagrams and plans, with their earlier versions and the trash. Exported backups include them.</li>
        <li>Documents from the document editor and boards from the team whiteboard. They are not part of exported backups, so download the ones you want to keep.</li>
        <li>AI connections, including any key you enter. They are left out of exported backups.</li>
        <li>A copy of pages you have opened, so that they work without a connection.</li>
        <li>Models you agreed to download, so that each is fetched only once.</li>
      </ul>
      <p>
        You can export it or erase all of it in <Link href="/settings#data">Settings</Link>.
      </p>
      <h2>Cookies and analytics</h2>
      <p>The site sets no cookies and shows no advertising.</p>
      <p>
        It counts visits with Vercel Web Analytics, which uses no cookies. Each page view reports the page’s path, the site you came from, and
        your country, device type, system and browser. Anything after a ? or # in the address, such as the settings or key in a shared link, is
        removed first. Your files and text are never part of it. See{" "}
        <a href="https://vercel.com/docs/analytics/privacy-policy" rel="noreferrer">
          what Vercel collects
        </a>
        .
      </p>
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
