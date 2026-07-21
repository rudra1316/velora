import {
  GitMerge, Scissors, Archive, Stamp, PenLine, RotateCw,
  MoveVertical, Trash2, Hash, Edit3, FileImage,
  FileCode, Files, BookOpen, Presentation, Table2,
  ImageIcon, Bot, User2, RefreshCw, Unlock, Shield, EyeOff, GitCompare,
} from 'lucide-react'

/** Top bar quick links (iLovePDF-style) */
export const quickNavLinks = [
  { label: 'Merge PDF', href: '/tools/pdf?tool=merge' },
  { label: 'Split PDF', href: '/tools/pdf?tool=split' },
  { label: 'Compress PDF', href: '/tools/pdf?tool=compress' },
  { label: 'Convert PDF', href: '/tools/convert', hasMenu: true },
]

/** Full mega menu — only tools that exist on this website */
export const toolCategories = [
  {
    title: 'Optimize PDF',
    items: [
      { label: 'Merge PDF', href: '/tools/pdf?tool=merge', icon: GitMerge, iconBg: 'bg-emerald-100 text-emerald-600' },
      { label: 'Split PDF', href: '/tools/pdf?tool=split', icon: Scissors, iconBg: 'bg-green-100 text-green-600' },
      { label: 'Compress PDF', href: '/tools/pdf?tool=compress', icon: Archive, iconBg: 'bg-teal-100 text-teal-600' },
    ],
  },
  {
    title: 'Convert to PDF',
    items: [
      { label: 'JPG to PDF', href: '/tools/convert?from=JPG&to=PDF', icon: FileImage, iconBg: 'bg-amber-100 text-amber-600' },
      { label: 'PNG to PDF', href: '/tools/convert?from=PNG&to=PDF', icon: FileImage, iconBg: 'bg-orange-100 text-orange-600' },
      { label: 'WebP to PDF', href: '/tools/convert?from=WebP&to=PDF', icon: FileImage, iconBg: 'bg-teal-100 text-teal-600' },
      { label: 'CSV to PDF', href: '/tools/convert?from=CSV&to=PDF', icon: Table2, iconBg: 'bg-lime-100 text-lime-700' },
      { label: 'Word to PDF', href: '/tools/convert?from=Word&to=PDF', icon: BookOpen, iconBg: 'bg-blue-100 text-blue-600' },
      { label: 'PowerPoint to PDF', href: '/tools/convert?from=PowerPoint&to=PDF', icon: Presentation, iconBg: 'bg-orange-100 text-orange-700' },
      { label: 'Excel to PDF', href: '/tools/convert?from=Excel&to=PDF', icon: Table2, iconBg: 'bg-emerald-100 text-emerald-700' },
      { label: 'HTML to PDF', href: '/tools/convert?from=HTML&to=PDF', icon: FileCode, iconBg: 'bg-pink-100 text-pink-600' },
      { label: 'Multi Image to PDF', href: '/tools/convert?from=Multi%20Image&to=PDF', icon: Files, iconBg: 'bg-violet-100 text-violet-600' },
    ],
  },
  {
    title: 'Convert from PDF',
    items: [
      { label: 'PDF to JPG', href: '/tools/convert?from=PDF&to=JPG', icon: ImageIcon, iconBg: 'bg-amber-100 text-amber-600' },
      { label: 'PDF to PNG', href: '/tools/convert?from=PDF&to=PNG', icon: ImageIcon, iconBg: 'bg-indigo-100 text-indigo-600' },
      { label: 'PDF to Word', href: '/tools/convert?from=PDF&to=Word', icon: BookOpen, iconBg: 'bg-blue-100 text-blue-600' },
      { label: 'PDF to PowerPoint', href: '/tools/convert?from=PDF&to=PowerPoint', icon: Presentation, iconBg: 'bg-purple-100 text-purple-600' },
      { label: 'PDF to Excel', href: '/tools/convert?from=PDF&to=Excel%20(CSV)', icon: Table2, iconBg: 'bg-emerald-100 text-emerald-700' },
    ],
  },
  {
    title: 'Edit PDF',
    items: [
      { label: 'Edit PDF', href: '/tools/editor', icon: Edit3, iconBg: 'bg-violet-100 text-violet-600' },
      { label: 'Rotate PDF', href: '/tools/pdf?tool=rotate', icon: RotateCw, iconBg: 'bg-purple-100 text-purple-600' },
      { label: 'Add Page Numbers', href: '/tools/pdf?tool=pagenums', icon: Hash, iconBg: 'bg-indigo-100 text-indigo-600' },
      { label: 'Add Watermark', href: '/tools/pdf?tool=watermark', icon: Stamp, iconBg: 'bg-fuchsia-100 text-fuchsia-600' },
      { label: 'Reorder Pages', href: '/tools/pdf?tool=reorder', icon: MoveVertical, iconBg: 'bg-teal-100 text-teal-600' },
      { label: 'Delete Pages', href: '/tools/pdf?tool=delete', icon: Trash2, iconBg: 'bg-red-100 text-red-600' },
    ],
  },
  {
    title: 'PDF Security',
    items: [
      { label: 'Unlock PDF', href: '/tools/pdf?tool=unlock', icon: Unlock, iconBg: 'bg-blue-100 text-blue-600' },
      { label: 'Protect PDF', href: '/tools/pdf?tool=protect', icon: Shield, iconBg: 'bg-indigo-100 text-indigo-600' },
      { label: 'Sign PDF', href: '/tools/pdf?tool=sign', icon: PenLine, iconBg: 'bg-sky-100 text-sky-600' },
      { label: 'Redact PDF', href: '/tools/pdf?tool=redact', icon: EyeOff, iconBg: 'bg-slate-100 text-slate-700' },
      { label: 'Compare PDF', href: '/tools/pdf?tool=compare', icon: GitCompare, iconBg: 'bg-violet-100 text-violet-600' },
    ],
  },
  {
    title: 'AI & Workflow',
    items: [
      { label: 'AI Assistant', href: '/tools/ai', icon: Bot, iconBg: 'bg-cyan-100 text-cyan-600' },
      { label: 'Resume Builder', href: '/tools/resume', icon: User2, iconBg: 'bg-emerald-100 text-emerald-700' },
      { label: 'All Converters', href: '/tools/convert', icon: RefreshCw, iconBg: 'bg-green-100 text-green-600' },
    ],
  },
]

/** Convert PDF dropdown — subset for quick access */
export const convertMenuCategories = toolCategories.filter(c =>
  c.title === 'Convert to PDF' || c.title === 'Convert from PDF',
)

/** Flat list for mobile menu */
export const allToolsFlat = toolCategories.flatMap(c =>
  c.items.map(item => ({ ...item, category: c.title })),
)
