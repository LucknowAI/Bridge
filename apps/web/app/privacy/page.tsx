import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import ArticlePage, { Contact } from "@/components/ui/ArticlePage";

export const metadata = { title: `Privacy Policy · ${BRAND.name}`, description: `What ${BRAND.name} knows about you, who sees it, and how to delete it.` };

/**
 * Describes what the app really does. When you change what is stored, shown
 * or sent to another company, change this page in the same pull request.
 */
export default function PrivacyPage() {
  return <ArticlePage title="Privacy Policy" updated="25 December 2026">
    <p>{BRAND.name} helps people at an event find who to meet. It is run by {BRAND.company}. This page says what we know about you, who sees it, and how to delete it.</p>

    <h2>What we know about you</h2>
    <ul>
      <li><strong>From the organiser:</strong> the details you gave when you registered, such as your name, e-mail, phone, work and links.</li>
      <li><strong>From you:</strong> your answers to our questions, your links, and what you choose to share.</li>
      <li><strong>From using it:</strong> who you asked to meet and their answers, and a place in the venue if you choose to tell someone. We keep your internet address for a day, to stop misuse of sign-in.</li>
    </ul>

    <h2>Who sees it</h2>
    <ul>
      <li><strong>Attendees of the same event</strong> see your name, what you do, your field, interests, goal, what people can ask you about, and your links. You can hide your profile at any time.</li>
      <li><strong>People you connect with</strong> see your e-mail or phone only if you share it.</li>
      <li><strong>One person who asks where you are</strong> sees the place you choose, for 15 minutes. We never track your location.</li>
      <li><strong>The organiser</strong> sees the registration list, who has signed in and who has finished a profile. They see how many people agreed to meet, never who.</li>
      <li><strong>If you report someone</strong>, the organiser sees what you wrote, not who you are. If it is about the only person who runs the event, the Bridge team gets it instead.</li>
    </ul>
    <p>If you run events, the {BRAND.name} team sees what you told us when you asked to join, your team&apos;s names and e-mails, and totals for your events. They do not see your attendees&apos; details in their pages.</p>
    <p>We do not sell your details, and we do not show advertisements.</p>

    <h2>How we suggest people</h2>
    <p>A computer compares profiles from the same event and orders them. To do that, your work, field, interests, goal and descriptions, and what you type in the search box, are sent to Google&apos;s Gemini service. Your name, e-mail, phone and links are not sent as part of this. If you write them inside a description, they are part of that text. Suggestions only change the order of a list. They decide nothing about you.</p>

    <h2>Companies that help us</h2>
    <ul>
      <li>Google, for suggestions as described above, and for sign-in if you choose Google.</li>
      <li>Resend, to deliver our e-mails.</li>
      <li>A hosting company, to run {BRAND.name} and store its data.</li>
    </ul>
    <p>Some of them work outside India.</p>

    <h2>How long we keep it</h2>
    <ul>
      <li>Your profile and connections: until you leave the event, or ask us to delete them.</li>
      <li>Where you said you are: one day.</li>
      <li>Sign-in codes: one day. Records of the e-mails we sent you: 30 days.</li>
      <li>Records of what organisers changed: one year, for safety.</li>
      <li>If you leave an event, we keep a scrambled form of your e-mail, so the same list does not add you again.</li>
    </ul>

    <h2>Your choices</h2>
    <ul>
      <li>Change or hide your profile, on the Profile page.</li>
      <li>Leave and delete your profile, on the same page. If you are on no other event, your account goes too.</li>
      <li>To see everything we have about you, correct it, or complain, <Contact />.</li>
    </ul>

    <h2>Cookies</h2>
    <p>We use one cookie to keep you signed in, and a short-lived one while you sign in with Google. There are no tracking cookies.</p>

    <h2>Age</h2>
    <p>{BRAND.name} is for people aged 18 and over.</p>

    <h2>Changes</h2>
    <p>When this page changes, the date at the top changes too. See also the <Link href="/terms">Terms</Link>.</p>
  </ArticlePage>;
}
