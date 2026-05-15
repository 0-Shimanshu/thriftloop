import { Droplets, Leaf } from 'lucide-react';

const SustainabilityScore = ({ impact }) => (
  <div className="impact-grid">
    <div>
      <Leaf size={20} />
      <strong>{Number(impact?.co2_saved || impact?.co2_saved_kg || 0).toFixed(1)} kg</strong>
      <span>CO2 saved</span>
    </div>
    <div>
      <Droplets size={20} />
      <strong>{Math.round(Number(impact?.water_saved || impact?.water_saved_l || 0)).toLocaleString('en-IN')} L</strong>
      <span>Water saved</span>
    </div>
  </div>
);

export default SustainabilityScore;
