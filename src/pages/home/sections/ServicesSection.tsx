import { MotionHeading } from "../../../components/ui/MotionHeading";
import { AppLink } from "../../../components/ui/AppLink";
import { SectionHead } from "../../../components/ui/SectionHead";
import { MotionNumber } from "../../../components/ui/MotionNumber";
import { SERVICES } from "../../../content/services";

export function ServicesSection() {
  return (
    <section className="light-section services-section" id="services">
      <SectionHead index="04" label="Services" axis="SERVICES" />
      <MotionHeading>Services</MotionHeading>
      <div className="services-list">
        {SERVICES.map((service) => {
          return (
            <AppLink className="service-row" href={service.path} key={service.path}>
              <MotionNumber value={service.number} />
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <span className="service-arrow" aria-hidden="true" />
            </AppLink>
          );
        })}
      </div>
    </section>
  );
}
