"use client";

import { useState, FormEvent } from "react";
import { useToast } from "@/components/toast";

export default function ProfileForm({
  name,
  age,
  gender,
  contactNumber,
  isPatient = false,
}: {
  name: string;
  age?: number;
  gender?: string;
  contactNumber?: string;
  isPatient?: boolean;
}) {
  const [nameVal, setNameVal] = useState(name);
  const [ageVal, setAgeVal] = useState(age?.toString() ?? "");
  const [genderVal, setGenderVal] = useState(gender ?? "Female");
  const [contactVal, setContactVal] = useState(contactNumber ?? "");

  const [infoLoading, setInfoLoading] = useState(false);

  const toast = useToast();

  async function saveInfo(e: FormEvent) {
    e.preventDefault();

    if (!nameVal.trim()) {
      toast.error("Name is required");
      return;
    }

    if (isPatient && ageVal && (Number(ageVal) < 0 || Number(ageVal) > 130 || !Number.isInteger(Number(ageVal)))) {
      toast.error("Please enter a valid age between 0 and 130.");
      return;
    }

    setInfoLoading(true);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameVal,
          contactNumber: contactVal,
          ...(isPatient && ageVal ? { age: Number(ageVal) } : {}),
          ...(isPatient ? { gender: genderVal } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");

      toast.success("Preferences updated successfully.");
    } catch (err: any) {
      toast.error(err.message ?? "Save failed");
    } finally {
      setInfoLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="card bg-white dark:bg-neutral-800 dark:border-neutral-700/60 shadow-sm">
        <h2 className="font-semibold text-neutral-900 dark:text-neutral-50 border-b border-neutral-100 dark:border-neutral-700/60 pb-3">
          Display & Clinical Details
        </h2>
        <form onSubmit={saveInfo} className="mt-4 space-y-4">
          <div>
            <label className="label dark:text-neutral-300">Name</label>
            <input
              className="input-field dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-50"
              value={nameVal}
              onChange={(e) => setNameVal(e.target.value)}
              placeholder="Your display name"
            />
          </div>

          {isPatient && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label dark:text-neutral-300">Age</label>
                <input
                  type="number"
                  min={0}
                  max={130}
                  className="input-field dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-50"
                  value={ageVal}
                  onChange={(e) => setAgeVal(e.target.value)}
                />
              </div>
              <div>
                <label className="label dark:text-neutral-300">Gender</label>
                <select
                  className="input-field dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-50"
                  value={genderVal}
                  onChange={(e) => setGenderVal(e.target.value)}
                >
                  <option>Female</option>
                  <option>Male</option>
                  <option>Other</option>
                  <option>Prefer not to say</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="label dark:text-neutral-300">Contact Number</label>
            <input
              className="input-field dark:bg-neutral-900 dark:border-neutral-700 dark:text-neutral-50"
              value={contactVal}
              onChange={(e) => setContactVal(e.target.value)}
              placeholder="e.g. +91 98765 43210"
            />
          </div>

          <button type="submit" disabled={infoLoading} className="btn-primary mt-2">
            {infoLoading ? "Saving…" : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
