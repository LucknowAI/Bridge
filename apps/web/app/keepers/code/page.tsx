import { newTotpSecret, sealStored, totpUri, unsealStored } from "@match-maker/auth";
import { BRAND } from "@match-maker/brand";
import { notFound, redirect } from "next/navigation";
import { renderSVG } from "uqr";
import { CodeForm } from "@/components/keepers/KeeperForms";
import KeeperShell from "@/components/keepers/KeeperShell";
import { getSession } from "@/lib/session";
import { getContainer } from "@/src/composition/container";
import { keeperCodeAction } from "../../actions/keeper.actions";

/** The second sign-in step: setting up an authenticator app once, then a code from it. */
export default async function KeeperCodePage() {
  const session = await getSession();
  if (!session) redirect("/login?returnTo=%2Fkeepers");
  const { keepers } = getContainer();
  const keeper = await keepers.find(session.attendeeId);
  if (!keeper) notFound();

  if (keeper.confirmed_at) {
    return <KeeperShell>
      <h1>One more step</h1>
      <p className="lede">Type the 6-digit code from your authenticator app. Bridge Keepers always need it.</p>
      <CodeForm action={keeperCodeAction} />
    </KeeperShell>;
  }

  // The same secret is shown again until it is confirmed, so a reload does not break a half-finished set-up.
  let secret = keeper.secret && await unsealStored(keeper.secret);
  if (!secret) {
    secret = newTotpSecret();
    await keepers.offerSecret(session.attendeeId, await sealStored(secret));
  }
  return <KeeperShell>
    <h1>Set up your second step</h1>
    <p className="lede">You can see every community, so a code from your phone protects this role.</p>
    <section className="panel">
      <ol className="steps" style={{ marginTop: 0 }}>
        <li><div><strong>Get an authenticator app</strong><p>Google Authenticator, Microsoft Authenticator or 1Password all work.</p></div></li>
        <li><div><strong>Scan this with the app</strong>
          <div className="qr-small" role="img" aria-label="QR code for your authenticator app" dangerouslySetInnerHTML={{ __html: renderSVG(totpUri(secret, session.email, BRAND.name), { border: 2 }) }} />
          <p>On this phone already? Type this key into the app: <strong className="secret">{secret.match(/.{1,4}/g)!.join(" ")}</strong></p></div></li>
        <li><div><strong>Type the code it shows</strong><CodeForm action={keeperCodeAction} /></div></li>
      </ol>
    </section>
  </KeeperShell>;
}
