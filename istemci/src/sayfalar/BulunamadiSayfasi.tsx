import { Link } from 'react-router';

export function BulunamadiSayfasi() {
  return (
    <section className="tam-ortala">
      <p className="buyuk-kod">404</p>
      <h1>Sayfa bulunamadı</h1>
      <Link to="/" className="dugme">Ana sayfaya dön</Link>
    </section>
  );
}
