interface SectionDividerProps {
  index: string;
  label: string;
}

export default function SectionDivider({ index, label }: SectionDividerProps) {
  return (
    <div className="flex items-center gap-4 py-8 px-4 md:px-11">
      <div className="flex items-center gap-3">
        <span className="font-mono text-[10px] text-volt tracking-[0.2em]">{index}</span>
        <div className="h-[1px] w-8 bg-gunmetal/50" />
      </div>
      <span className="font-mono text-[10px] text-steel tracking-[0.3em] uppercase whitespace-nowrap">
        {label}
      </span>
      <div className="h-[1px] w-full bg-gunmetal/30" />
    </div>
  );
}
