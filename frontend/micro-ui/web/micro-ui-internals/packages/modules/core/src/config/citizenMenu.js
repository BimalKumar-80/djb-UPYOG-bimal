import { getCitizenServices, getComplaintService } from "./citizenServices";

/* Pages that stay available by address but are not part of the citizen menu */
const HIDDEN_LINKS = ["/digit-ui/citizen/verificationsearch-home"];

/* The name a service has in the citizen menu, if it is there */
export const getServiceName = (t, code) =>
  getCitizenServices(t).find(({ link }) => link === `/digit-ui/citizen/${code.toLowerCase()}-home`)?.name;

/* Puts the citizen services after Home, then any other service switched on in MDMS */
export const withCitizenServices = ({ t, menuItems, linkData, uiHomePage }) => {
  const services = [...getCitizenServices(t), getComplaintService(t, uiHomePage)]
    .filter((service) => service.link)
    .map((service) => ({ type: "link", text: service.name, icon: service.Icon, link: service.link }));
  const listed = [...services.map((service) => service.link), ...HIDDEN_LINKS];

  const otherServices = Object.keys(linkData || {})
    .sort((a, b) => a.localeCompare(b))
    .map((key) => ({ key, item: linkData[key]?.[0] }))
    .filter(({ item }) => item?.sidebar === "digit-ui-links" && !listed.includes(item?.sidebarURL))
    .map(({ key, item }) => ({
      type: item.sidebarURL?.includes("digit-ui") ? "link" : "external-link",
      text: t(`ACTION_TEST_${Digit.Utils.locale.getTransformedLocale(key)}`),
      icon: item.leftIcon,
      link: item.sidebarURL,
    }));

  const [home, ...rest] = menuItems;
  return [home, ...services, ...otherServices, ...rest];
};

/* A service stays marked on its inner pages too: ws-home covers /ws/... */
export const isCurrentItem = (pathname, link) => {
  if (!link) return false;
  if (pathname === link || pathname === `${link}/`) return true;
  return link !== "/digit-ui/citizen" && pathname.startsWith(`${link.replace(/-home$/, "")}/`);
};
