"use client";

import {useState} from "react";

export default function GuideWorksheet({slug, template}: {slug:string; template:string}) {
  const [heading, ...blocks] = template.trim().split(/\r?\n\r?\n/);
  const warning = blocks.pop();
  const labels = blocks.map(block => block.split(/\r?\n/)[0]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const hasNotes = answers.some(value => value?.trim());
  function save() {
    try {
      const content = [heading, ...labels.map((label,i) =>
        label + "\n" + (answers[i]?.trim() || "________________________")), warning].join("\n\n");
      const url = URL.createObjectURL(new Blob([content], {type:"text/plain;charset=utf-8"}));
      const link = document.createElement("a");
      link.href = url;
      link.download = slug + "-notes.txt";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage("Download requested. Check your downloads before leaving.");
    } catch {
      setMessage("Download unavailable. Copy your notes before leaving this page.");
    }
  }
  return <details className="guide-sheet">
    <summary>{heading.replace(/^Playlist Submission \| /,"")}</summary>
    <p>Fill in any fields you need. Your notes stay in this tab. Download them before leaving or refreshing.</p>
    <p>{warning}</p>
    {labels.map((label,i) => <label key={label}>{label}
      <textarea rows={2} autoComplete="off" value={answers[i] ?? ""} onChange={event=>{
        const next = answers.slice();
        next[i] = event.currentTarget.value;
        setAnswers(next);
        setMessage("");
      }}/>
    </label>)}
    <button type="button" className="primary" disabled={!hasNotes} onClick={save}>Download my notes (.txt)</button>
    <div role="status">{message}</div>
  </details>;
}
