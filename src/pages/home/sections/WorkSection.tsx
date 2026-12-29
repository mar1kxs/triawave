import { SiteImage } from "../../../components/ui/SiteImage";
import { MotionHeading } from "../../../components/ui/MotionHeading";
import { AppLink } from "../../../components/ui/AppLink";
import { SectionHead } from "../../../components/ui/SectionHead";
import { Reveal } from "../../../components/ui/Reveal";
import { homeProjects, homeProjectImage } from "../../../data/projects";
import { PROJECT_WEBSITE_LINKS } from "../../../data/project-links";

export function WorkSection() {
  const projects = homeProjects();
  return (
    <section className="work-section" id="work">
      <SectionHead index="02" label="Selected work" axis="WORK" />
      <Reveal className="work-intro">
        <MotionHeading>Selected work</MotionHeading>
        <p>A small number of projects, each<br />built around a specific business goal</p>
      </Reveal>
      <div className="work-grid">
        {projects.map((project, index) => (
          <Reveal className={`work-card work-${index + 1}`} key={project.id}>
            <div className="work-image">
              {homeProjectImage(project) && <SiteImage src={homeProjectImage(project)?.src} mobileSrc={project.images.square?.src} alt={project.imageAlt} loading="lazy" sizes={index === 0 ? "(max-width: 900px) 90vw, 95vw" : "(max-width: 900px) 90vw, 48vw"} decoding="async" />}
              <span className="home-project-title" aria-hidden="true">{project.imageTitle}</span>
              <div className="home-project-tags" aria-hidden="true">{project.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
            </div>
            <div className="work-copy">
              <span>{project.subtitle}</span>
              <h3>{project.title}</h3>
              <p>{project.description}</p>
              <small>{project.services}</small>
              {project.id !== "kuberg-app" && <AppLink href={PROJECT_WEBSITE_LINKS[project.id] ?? project.href ?? "/work"} className="text-link"
                target={PROJECT_WEBSITE_LINKS[project.id] ? "_blank" : undefined}
                rel={PROJECT_WEBSITE_LINKS[project.id] ? "noopener noreferrer" : undefined}>
                Explore the project <span aria-hidden="true" />
              </AppLink>}
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
