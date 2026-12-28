"use client";

import { useState } from "react";
import { AskButton } from "@/components/ask";
import { StatCard, Badge, Button, Card, CardHeader, Field, Input, Select, Table } from "@/components/ui";
import { saveAttendance } from "@/lib/attendance-actions";

type Row = {
  id: string;
  name: string;
  email: string;
  admissionNo: string;
};

type StatusValue = "PRESENT" | "ABSENT" | "";

const toggleBase =
  "h-11 w-11 cursor-pointer rounded-lg text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2";

export function AttendanceTable({
  classes,
  batchId,
  dateValue,
  students,
  statusMap,
  basePath,
  justSaved = false,
}: {
  classes: { id: string; title: string; completed: boolean }[];
  batchId: string;
  dateValue: string;
  students: Row[];
  statusMap: Record<string, string>;
  basePath: string;
  justSaved?: boolean;
}) {
  const [statuses, setStatuses] = useState<Record<string, StatusValue>>(() => {
    const initial: Record<string, StatusValue> = {};
    for (const s of students) {
      const v = statusMap[s.id];
      initial[s.id] = v === "PRESENT" || v === "ABSENT" ? v : "";
    }
    return initial;
  });

  const present = students.filter((s) => statuses[s.id] === "PRESENT").length;
  const absent = students.filter((s) => statuses[s.id] === "ABSENT").length;
  const unmarked = students.length - present - absent;
  const back = `${basePath}?batch=${batchId}&date=${dateValue}`;
  const chosen = classes.find((c) => c.id === batchId);
  const locked = Boolean(chosen?.completed);

  function toggle(id: string, next: StatusValue) {
    setStatuses((prev) => ({ ...prev, [id]: prev[id] === next ? "" : next }));
  }

  function markAll(next: "PRESENT" | "ABSENT") {
    const updated: Record<string, StatusValue> = {};
    for (const s of students) updated[s.id] = next;
    setStatuses(updated);
  }

  return (
    <div className="space-y-4">
      {justSaved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-medium text-emerald-800">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M21.8 10A10 10 0 1 1 17 3.3" />
            <path d="m9 11 3 3L22 4" />
          </svg>
          Attendance saved successfully.
        </div>
      )}
      <Card>
        <CardHeader title="Select class & date" />
        <form method="get" action={basePath} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 px-5 pb-5 pt-1 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto]">
          <div className="max-md:col-span-2"><Field label="Class">
            <Select name="batch" defaultValue={batchId}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </Select>
          </Field></div>
          <Field label="Date">
            <Input type="date" name="date" defaultValue={dateValue} />
          </Field>
          <Button type="submit" variant="secondary">Show</Button>
        </form>
      </Card>

      <div className="grid grid-cols-3">
        <StatCard label="Present" value={present} />
        <StatCard label="Absent" value={absent} />
        <StatCard label="Not marked" value={unmarked} />
      </div>

      <Card>
        <CardHeader
          title="Mark attendance"
          subtitle="P is present, A is absent. Save once at the end."
          action={
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => markAll("PRESENT")}
                disabled={students.length === 0}
              >
                Mark all present
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => markAll("ABSENT")}
                disabled={students.length === 0}
              >
                Mark all absent
              </Button>
            </div>
          }
        />
        <form action={saveAttendance}>
          <input type="hidden" name="batchId" value={batchId} />
          <input type="hidden" name="date" value={dateValue} />
          <input type="hidden" name="back" value={back} />
          <div className="roll"><Table side={3} head={["Student", "Roll no", "Status", "Mark present / absent"]}>
            {students.map((s) => {
              const status = statuses[s.id];
              return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{s.name}</p>
                    <p className="text-sm text-slate-500">{s.email}</p>
                  </td>
                  <td className="px-4 py-3  text-sm text-slate-600">{s.admissionNo}</td>
                  <td className="px-4 py-3">
                    {status === "PRESENT" ? (
                      <Badge tone="green">Present</Badge>
                    ) : status === "ABSENT" ? (
                      <Badge tone="red">Absent</Badge>
                    ) : (
                      <Badge tone="gray">Not marked</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Mark present"
                        aria-pressed={status === "PRESENT"}
                        onClick={() => toggle(s.id, "PRESENT")}
                        className={
                          toggleBase +
                          " focus-visible:ring-emerald-300 " +
                          (status === "PRESENT"
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "border border-slate-300 bg-white text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700")
                        }
                      >
                        P
                      </button>
                      <button
                        type="button"
                        aria-label="Mark absent"
                        aria-pressed={status === "ABSENT"}
                        onClick={() => toggle(s.id, "ABSENT")}
                        className={
                          toggleBase +
                          " focus-visible:ring-rose-300 " +
                          (status === "ABSENT"
                            ? "bg-rose-600 text-white hover:bg-rose-700"
                            : "border border-slate-300 bg-white text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700")
                        }
                      >
                        A
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {students.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-base text-slate-500">
                  No students in this class on this day.
                </td>
              </tr>
            )}
          </Table></div>
          {students.map((s) => (
            <input
              key={s.id}
              type="hidden"
              name={`status_${s.id}`}
              value={statuses[s.id]}
            />
          ))}
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-slate-200 bg-white px-5 py-3 max-lg:bottom-[calc(3.75rem+env(safe-area-inset-bottom))]">
            <p className="text-base text-slate-500">
              {present + absent} of {students.length} marked
            </p>
            {locked ? <p className="text-slate-600">This batch is completed. Its attendance can be seen, not changed.</p> : <AskButton
              disabled={students.length === 0}
              ask={`Save attendance for ${dateValue.split("-").reverse().join("/")}?`}
              note={`${chosen?.title ?? "Class"}: ${present} present, ${absent} absent${students.length - present - absent > 0 ? `, ${students.length - present - absent} not marked` : ""}.`}
              yes="Yes, save"
            >
              Save attendance
            </AskButton>}
          </div>
        </form>
      </Card>
    </div>
  );
}
