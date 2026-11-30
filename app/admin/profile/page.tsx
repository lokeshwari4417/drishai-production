import { getLocalActor } from "@/lib/local-context";
import { prisma } from "@/lib/prisma";
import ProfileForm from "@/components/profile-form";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function AdminProfilePage() {
  const actor = await getLocalActor("ADMIN");
  const user = await prisma.user.findUnique({ where: { id: actor.id } }).catch(() => null);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-brand-400 hover:underline mb-1">
          <ArrowLeft size={13} />
          Back to Operations
        </Link>
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 font-display">
          Platform Preferences
        </h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Manage local clinic operations display preferences.
        </p>
      </div>

      <div className="max-w-lg">
        <ProfileForm
          name={actor.name}
          contactNumber={user?.phoneNumber ?? undefined}
          isPatient={false}
        />
      </div>
    </div>
  );
}
