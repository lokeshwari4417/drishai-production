import { getLocalActor } from "@/lib/local-context";
import { prisma } from "@/lib/prisma";
import ProfileForm from "@/components/profile-form";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function NgoProfilePage() {
  const actor = await getLocalActor("NGO");
  const user = await prisma.user.findUnique({ where: { id: actor.id } }).catch(() => null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 font-display">
            Camp Coordinator Settings
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Configure organization display and phone preferences for community screenings.
          </p>
        </div>
        <Link href="/ngo" className="btn-secondary !px-3 !py-1.5 text-xs flex items-center gap-1">
          <ArrowLeft size={13} />
          Back to Camps
        </Link>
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
