"use client";

import { Printer } from "lucide-react";

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-secondary !px-4 !py-2 text-sm print:hidden"
    >
      <Printer size={15} />
      <span>Print Report</span>
    </button>
  );
}
