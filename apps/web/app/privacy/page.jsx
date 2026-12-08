import LegalLayout from "../../components/site/LegalLayout.jsx";

export const metadata = {
  title: "Privacy policy · Mr. Bridge",
  description: "How Mr. Bridge handles event, account, and profile information.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy, with people in mind."
      updated="December 2026"
      intro="Mr. Bridge helps event communities make useful introductions. This policy explains what information is used to provide that experience and the choices available to you."
    >
      <section>
        <h2>Information used for an event</h2>
        <p>
          Event organizers may provide attendee details such as your name, email
          address, or phone number so you can access an event. If you join, we
          process the details you submit in your profile, including your interests,
          goals, and professional context.
        </p>
      </section>
      <section>
        <h2>How information is used</h2>
        <p>
          We use this information to authenticate your account, operate event
          registration, suggest relevant connections, support introductions, and
          keep the service secure. Matching suggestions are intended to help you
          discover people; you decide whether to start a conversation.
        </p>
      </section>
      <section>
        <h2>When information is shared</h2>
        <p>
          Your event profile is used to make matching possible for that event.
          Contact details are shown to another attendee only after you accept an
          introduction. Organizers can manage their event roster and event
          settings. We do not sell personal information.
        </p>
      </section>
      <section>
        <h2>Storage, security, and retention</h2>
        <p>
          Information is retained as needed to provide and protect the service
          and to support the event. We use access controls and safeguards designed
          to protect account and event data, but no online service can guarantee
          absolute security.
        </p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can choose what to include in your profile. For access, correction,
          or deletion requests, contact the organizer of the event or the Mr.
          Bridge maintainers through the <a href="https://github.com/UtsavSh-0/Bridge">project’s GitHub repository</a>. Some records
          may need to be retained for security, operational, or legal reasons.
        </p>
      </section>
      <section>
        <h2>Updates and contact</h2>
        <p>
          This policy may be updated as the service changes. The current version
          will be published on this page. For questions, contact your event
          organizer or open an issue in the <a href="https://github.com/UtsavSh-0/Bridge/issues">Mr. Bridge GitHub repository</a>.
        </p>
      </section>
      <section>
        <h2>Third-party services</h2>
        <p>
          Maintainer profile images on the homepage are delivered by GitHub.
          Visiting GitHub links is subject to GitHub’s own privacy practices.
        </p>
      </section>
    </LegalLayout>
  );
}
