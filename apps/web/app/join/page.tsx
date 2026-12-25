import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import JoinForm from "@/components/JoinForm";
import Brand from "@/components/ui/Brand";
import { getSession } from "@/lib/session";
import { joinAction } from "../actions/join.actions";

export const metadata = { title: `${BRAND.runYourEvent}`, description: "Help your attendees meet the right people. Tell us about your community." };

export default async function JoinPage() {
  const session = await getSession();
  return <div className="shell">
    <header className="shell-top"><Link className="brand-link" href="/"><Brand /></Link><span className="shell-event" />{!session && <Link className="top-link" href="/login">Sign in</Link>}</header>
    <main><JoinForm action={joinAction} known={session && { name: session.name, email: session.email }} /></main>
  </div>;
}
