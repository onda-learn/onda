import { redirect } from 'next/navigation'

// The lesson page sends a signed-out visitor to sign-in.
export default function HomePage() {
  redirect('/lessons')
}
