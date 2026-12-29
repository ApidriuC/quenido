import { Tabs } from 'expo-router';
import { tabMotion, useStill } from '../../presentation/components/motion';
import { PrizeParty } from '../../presentation/components/PrizeParty';
import { SideBar } from '../../presentation/components/SideBar';
import { TabBar } from '../../presentation/components/TabBar';
import { useSize } from '../../presentation/components/useSize';
import { color } from '../../presentation/theme/theme';

export default function TabsLayout() {
  const still = useStill(), desk = useSize() === 'desk';
  return (
    <>
      <Tabs screenOptions={{ ...tabMotion(still), headerShown: false, tabBarPosition: desk ? 'left' : 'bottom', sceneStyle: { backgroundColor: color.pink } }} tabBar={(props) => (desk ? <SideBar {...props} /> : <TabBar {...props} />)}>
        <Tabs.Screen name="home" /><Tabs.Screen name="money" /><Tabs.Screen name="market" /><Tabs.Screen name="chores" /><Tabs.Screen name="dates" /><Tabs.Screen name="goals" /><Tabs.Screen name="notes" /><Tabs.Screen name="nest" />
      </Tabs>
      <PrizeParty />
    </>
  );
}
