import surface from '../../assets/grin-surface.png';
import light from '../../assets/grin-light.png';
import accent from '../../assets/grin-accent.png';


const marks = { surface, light, accent };

export default function BrandMark({ variant = 'surface', className = '', width, height, alt = 'FACt.Smack' }) {
  return <img src={marks[variant]} width={width} height={height} className={`brand-mark ${className}`} alt={alt} />;
}
