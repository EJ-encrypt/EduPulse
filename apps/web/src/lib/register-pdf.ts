/**
 * Class register as a PDF, with each student's login details.
 *
 * Passwords are stored hashed, so they can only be printed right after they
 * are created or reset. Anyone else's password cell says so.
 */

export interface RegisterRow {
  surname: string;
  firstName: string;
  studentId: string;
  /** Known only straight after the student was added or their password reset. */
  password?: string;
  active?: boolean;
}

export async function downloadRegisterPdf(options: {
  schoolName: string;
  className: string;
  rows: RegisterRow[];
  /** Shown under the title, e.g. "New students". */
  subtitle?: string;
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const ink: [number, number, number] = [56, 73, 89];
  const brand: [number, number, number] = [85, 117, 149];

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...ink);
  doc.text(options.schoolName, 40, 52);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(...brand);
  doc.text(`${options.className} class register${options.subtitle ? ` · ${options.subtitle}` : ""}`, 40, 72);

  doc.setFontSize(9);
  doc.setTextColor(110, 120, 130);
  const printed = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  doc.text(`Printed ${printed} · ${options.rows.length} student${options.rows.length === 1 ? "" : "s"}`, 40, 88);

  const missingPasswords = options.rows.some((r) => !r.password);

  autoTable(doc, {
    startY: 104,
    head: [["No.", "Surname", "First name", "Student ID", "Password"]],
    body: options.rows.map((r, i) => [
      String(i + 1),
      r.surname,
      r.firstName,
      r.studentId,
      r.password ?? (r.active === false ? "Inactive" : "Not shown*"),
    ]),
    theme: "grid",
    styles: { font: "helvetica", fontSize: 10, cellPadding: 6, textColor: [35, 49, 64], lineColor: [219, 229, 239] },
    headStyles: { fillColor: ink, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [244, 248, 252] },
    columnStyles: {
      0: { cellWidth: 36, halign: "right" },
      3: { font: "courier", fontStyle: "bold" },
      4: { font: "courier", fontStyle: "bold" },
    },
    margin: { left: 40, right: 40 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(110, 120, 130);
  const notes = [
    "Students sign in at the EduPulse login page: choose Student, pick the school, then enter the Student ID and password.",
    ...(missingPasswords
      ? ["* Passwords are stored securely and can only be printed when they are created or reset. Reset a password from Classes to print it."]
      : []),
    "Keep this sheet private and hand each student only their own details.",
  ];
  doc.text(doc.splitTextToSize(notes.join("\n"), pageWidth - 80), 40, finalY + 22);

  const safe = `${options.className}`.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  doc.save(`${safe || "class"}-register.pdf`);
}
