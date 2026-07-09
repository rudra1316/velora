import { BRAND_NAME, LOGO_PATH } from '../../config/brand.js'

const sizes = {
  sm: { img: 'h-8 w-8', text: 'text-base' },
  md: { img: 'h-10 w-10', text: 'text-lg' },
  lg: { img: 'h-12 w-12', text: 'text-xl' },
  xl: { img: 'h-14 w-14', text: 'text-2xl' },
}

export default function VeloraLogo({
  size = 'md',
  showText = true,
  className = '',
  textClassName = '',
  variant = 'default',
}) {
  const config = sizes[size] || sizes.md

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src={LOGO_PATH}
        alt={`${BRAND_NAME} logo`}
        className={`${config.img} shrink-0 rounded-full object-cover shadow-sm ring-1 ring-black/5`}
      />
      {showText && (
        <span className={`font-display font-bold tracking-tight ${variant === 'light' ? 'text-white' : 'text-gray-900'} ${config.text} ${textClassName}`}>
          {variant === 'light'
            ? <>Vel<span className="text-emerald-200">ora</span></>
            : <>Vel<span className="gradient-text">ora</span></>}
        </span>
      )}
    </div>
  )
}
