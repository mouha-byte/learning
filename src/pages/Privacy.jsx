import { Link } from 'react-router-dom'

// À faire relire : texte de base, adapté à la loi organique tunisienne n° 2004-63 sur les données personnelles.
export default function Privacy() {
  return (
    <div className="main" style={{ maxWidth: 720 }}>
      <p className="small"><Link to="/">Retour à bacademy</Link></p>
      <h1>Politique de confidentialité</h1>
      <div className="card stack">
        <p><b>Données collectées :</b> nom, e-mail, section, lycée, avancement dans les cours et séries, messages envoyés pendant les directs. Aucune donnée bancaire, aucun numéro de téléphone. Avec la connexion Google, seuls le nom, l'e-mail et la photo de profil sont transmis par Google. La photo de profil (Google ou importée) est facultative et visible par l'administrateur.</p>
        <p><b>Finalité :</b> donner accès aux cours, suivre la progression de l'élève et animer les cours en direct. Les données ne sont ni vendues ni utilisées pour de la publicité.</p>
        <p><b>Élèves mineurs :</b> l'inscription d'un élève de moins de 18 ans suppose l'accord de son parent ou tuteur légal, conformément à la loi organique n° 2004-63 du 27 juillet 2004 relative à la protection des données à caractère personnel.</p>
        <p><b>Accès :</b> seuls l'élève et l'administrateur voient le profil. Les enseignants voient uniquement le prénom et le nom dans le chat des directs.</p>
        <p><b>Vidéos :</b> lues via YouTube en mode « confidentialité renforcée » (youtube-nocookie.com).</p>
        <p><b>Hébergement :</b> base de données en Europe ; sauvegarde quotidienne.</p>
        <p><b>Vos droits :</b> accès, rectification (page Profil) et suppression du compte sur simple demande à l'administrateur.</p>
      </div>
    </div>
  )
}
