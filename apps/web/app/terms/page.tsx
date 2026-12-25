import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import ArticlePage, { Contact } from "@/components/ui/ArticlePage";

export const metadata = { title: `Terms · ${BRAND.name}`, description: `The rules for using ${BRAND.name} at an event.` };

export default function TermsPage() {
  return <ArticlePage title="Terms" updated="25 December 2026">
    <p>These are the rules for using {BRAND.name}, which is run by {BRAND.company}. By using it you agree to them.</p>

    <h2>For everyone</h2>
    <ul>
      <li>You must be 18 or over, and use your own e-mail address.</li>
      <li>Say true things about yourself.</li>
      <li>Treat people with respect. A no is a no: do not ask again another way.</li>
      <li>Use what someone shares only to meet them. Do not collect, copy or sell other people&apos;s details.</li>
      <li>Do not try to break {BRAND.name} or see what is not meant for you.</li>
    </ul>
    <p>If someone makes you uncomfortable, use &ldquo;Hide or report&rdquo; on the Connections page, or speak to the organiser. In danger, call the emergency services first.</p>

    <h2>For organisers</h2>
    <ul>
      <li>Add only people who registered for your event and know they may be introduced to each other.</li>
      <li>Use the list only for that event.</li>
      <li>Read reports quickly and act fairly.</li>
      <li>You are responsible for your event, its venue and its safety.</li>
    </ul>

    <h2>What we promise, and what we cannot</h2>
    <p>Suggestions are ideas, not guarantees. We do not check who people are, and we are not part of what you agree with someone you meet. We work to keep {BRAND.name} running, but it may sometimes be unavailable.</p>
    <p>We may remove a person or an event that breaks these rules.</p>

    <h2>Your words are yours</h2>
    <p>What you write stays yours. You let us show it to the other attendees of your event, and use it to suggest people, as the <Link href="/privacy">Privacy Policy</Link> says.</p>

    <h2>Law and questions</h2>
    <p>These terms follow the law of India. For questions, <Contact />.</p>
  </ArticlePage>;
}
