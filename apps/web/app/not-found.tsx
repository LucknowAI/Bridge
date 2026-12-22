import Link from "next/link";
import Brand from "@/components/ui/Brand";

export default function NotFound() {
  return <main className="door">
    <Brand />
    <h1>Page not found</h1>
    <p>This event or page does not exist, or it is not open right now.</p>
    <Link className="btn" href="/">Go to the start</Link>
  </main>;
}
