import LegalLayout from "../../components/site/LegalLayout.jsx";

export const metadata = {
  title: "Terms & conditions · Mr. Bridge",
  description: "Terms for using Mr. Bridge at community events.",
};

export default function TermsPage() {
  return (
    <LegalLayout
      title="A few terms for crossing."
      updated="December 2026"
      intro="By using Mr. Bridge, you agree to these terms. Event-specific instructions from your organizer may also apply."
    >
      <section>
        <h2>Using the service</h2>
        <p>
          Mr. Bridge provides tools for event registration, attendee profiles,
          connection suggestions, and introductions. Use the service only for
          lawful purposes and provide accurate information when claiming or
          managing an account.
        </p>
      </section>
      <section>
        <h2>Respectful participation</h2>
        <p>
          Treat other attendees respectfully. Do not impersonate others, misuse
          contact information, harass people, interfere with events, or attempt
          to access accounts or data that are not yours. Organizers may manage
          access to their events and rosters.
        </p>
      </section>
      <section>
        <h2>Introductions and suggestions</h2>
        <p>
          Connection suggestions are informational and are not guarantees of
          compatibility, outcomes, or another person’s availability. You choose
          whether to accept or respond to an introduction. Respect another
          attendee’s decision and privacy.
        </p>
      </section>
      <section>
        <h2>Accounts and availability</h2>
        <p>
          Keep your sign-in details secure and use only accounts you are
          authorized to access. We may suspend access when needed to protect
          users, events, or the service. We work to keep Mr. Bridge available,
          but cannot promise uninterrupted or error-free operation.
        </p>
      </section>
      <section>
        <h2>Our content and changes</h2>
        <p>
          Mr. Bridge and its software are provided under the project’s applicable
          open-source license. These terms do not transfer ownership of your
          profile content. We may update the service or these terms; continued
          use after an update means you accept the revised terms.
        </p>
      </section>
      <section>
        <h2>Questions</h2>
        <p>
          If you have a question about these terms or an event, contact its
          organizer or the Mr. Bridge maintainers through the <a href="https://github.com/UtsavSh-0/Bridge/issues">project’s GitHub repository</a>.
        </p>
      </section>
    </LegalLayout>
  );
}
