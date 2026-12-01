<template>
  <ul :class="$style.asideNav" role="menu">
    <li v-for="item in menus" :key="item.to" :class="$style.navItem" role="presentation">
      <router-link
        :class="[$style.link, { [$style.active]: activePath == item.to }]" role="tab"
        :aria-selected="activePath == item.to" :to="item.to"
        @click="handleClick(item.to)"
      >
        <div :class="$style.left">
          <div :class="$style.icon">
            <span v-if="item.isNeteaseIcon" :class="$style.neteaseIcon" />
            <svg v-else :viewBox="item.iconSize">
              <use :xlink:href="item.icon" />
            </svg>
          </div>
          <span :class="$style.navName">{{ item.name }}</span>
        </div>
      </router-link>
    </li>
  </ul>
</template>

<script>
import { computed } from '@common/utils/vueTools'
import { useRoute } from '@common/utils/vueRouter'
import { useI18n } from '@renderer/plugins/i18n'
import { appSetting } from '@renderer/store/setting'
import { emitNavReselect } from '@renderer/store/navReselect'

// Ported from Any Listen: components/layout/Aside/Nav.svelte

export default {
  setup() {
    const t = useI18n()
    const route = useRoute()

    const menus = computed(() => {
      return [
        {
          to: '/home',
          name: t('home'),
          icon: '#icon-home',
          iconSize: '0 0 24 24',
          enable: true,
        },
        // LX-N: 我的网易云
        {
          to: '/myNetease',
          name: t('netease__title'),
          // LX-N: 用网易云 logo
          isNeteaseIcon: true,
          icon: '#icon-musicFolder',
          iconSize: '0 0 24 24',
          enable: true,
        },
        {
          to: '/search',
          name: t('online__type_search'),
          icon: '#icon-search',
          iconSize: '0 0 24 24',
          enable: true,
        },
        {
          to: '/songList/list',
          name: t('online__type_songlist'),
          icon: '#icon-music_library',
          iconSize: '0 0 24 24',
          enable: true,
        },
        {
          to: '/leaderboard',
          name: t('online__type_top_songs'),
          icon: '#icon-increase',
          iconSize: '0 0 24 24',
          enable: true,
        },
        {
          to: '/download',
          name: t('download'),
          icon: '#icon-download-2',
          iconSize: '0 0 425.2 425.2',
          enable: appSetting['download.enable'],
        },
        {
          to: '/stats',
          name: t('stats__title'),
          icon: '#icon-clock',
          iconSize: '0 0 24 24',
          enable: true,
        },
        // LX-N: 本地音乐（替代导入与同步）
        {
          to: '/localMusic',
          name: t('local__title'),
          icon: '#icon-local_music',
          iconSize: '0 0 24 24',
          enable: true,
        },
        {
          to: '/setting',
          name: t('setting'),
          icon: '#icon-settings',
          iconSize: '0 0 24 24',
          enable: true,
        },
      ].filter(m => m.enable)
    })

    const activePath = computed(() => {
      const path = route.path
      if (path.startsWith('/songList')) return '/songList/list'
      return menus.value.some(m => m.to == path) ? path : ''
    })

    // the open section clicked again: back to its start
    const handleClick = (to) => {
      if (route.path == to) emitNavReselect(to)
    }

    return {
      menus,
      activePath,
      handleClick,
    }
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.asideNav {
  display: flex;
  flex: none;
  flex-flow: column nowrap;
  padding: 0 12px;
}
.navItem {
  position: relative;
}
.link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px;
  color: var(--color-primary-font);
  text-decoration: none;
  cursor: pointer;
  outline: none;
  border-radius: @radius-border;
  transition: @transition-fast;
  transition-property: background-color, opacity;
  .mixin-ellipsis-1();

  &.active {
    cursor: default;
    background-color: var(--color-primary-light-300-alpha-700);
  }

  &:hover {
    color: var(--color-primary-font);
    &:not(.active) {
      background-color: var(--color-primary-light-400-alpha-700);
      opacity: 0.8;
    }
  }
  &:active:not(.active) {
    background-color: var(--color-primary-light-300-alpha-600);
    opacity: 0.6;
  }
}

.left {
  display: flex;
  gap: 6px;
  align-items: center;
}

.icon {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  & > svg {
    height: 20px;
    width: 20px;
  }
}
.navName {
  font-size: 13px;
  line-height: 1.2;
}

.neteaseIcon {
  display: block;
  // LX-N: 布局占位与其他图标一致（20px）保证文字对齐；用 scale 视觉放大 2px
  width: 20px;
  height: 20px;
  transform: scale(1.1);
  opacity: 0.75;
  background-color: currentColor;
  -webkit-mask-image: url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAARoAAAFACAYAAABjprMrAAAJRklEQVR4nO3d2XLbRhRAQTPl//9lpBhHZZnWQgKz3KX7NWWFmOVgAFnWjx8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACp3HZ/APjIcRzHmZG53W7WdEAmhbRReZb47Cc0lI7MI9HZQ2hoEZiPiM46QkO7wDwSnPmEhtaReU9w5vln4teGNJHJ8hmzcqJhqqyb1+lmLCcapskameyfPSKhYYoKG7XCNUQhNAxXaYNWupadhIahKm7Mite0mtAwTOUNWfnaVhAahuiwETtc4yxCA0wnNFzW6U7f6VpHEhousfF4htDAi8T1dT9P/BmSLPrZf43ehuNZftYpoTMbfHR0ukfGz0K9xqNTIvfNfXaDdw8DewlN8cA8fp0xn6g3p5nXeUcT0Mwg3L+2jcJqQhNMhlPHzs/4WSRXfSaRPsfL4KYb+MqGyfCbC2Z9RqE5x4lmswwnmB2ubui3Pz9yfEXmPC+DNxKZ+Rv6/rVGfD2RuUZoEn8X6epn+BHQrA195euKzHVCs1jUDd7h85853YjMGN7RLJJ5g1bzzPsbgRnLd50aR+bsZvIdHV7lRNMwMHfu2KzkHU3DyMBqQjOByBg3/iQ0DSPjsYnVvKNpFBjYRWgaRcZJhl08Ol3UMTKCxauE5oKOkYEzhKZwZEb9QOFKGcaV13lHU3AzZIsL9QlNocgIDFF5dHqByKwReZw5x4km8eJ3giELJ5qEkcn4kjf7mHON0CQSKTArPofY1OHRKcFijxIXOMuJ5gsis1+Ef1+Z69wpP7F7cWc5xWT5XVTs5UTzAZGJyekmL3eIByKTa7zeOO3E5mVwEDbK2OAZz1icaALcnTNuiignmYpjW5FJ2Lx5Mm2ELHGpMNbVGPj/iUzdwHxEdNYSGpFpFZhHgrNG+9A4yfQMzHtiM1/r0KzeUNEXdLfAZJ2njPyFPfxFuAeCO17bcjvN2FDPcLoZw4mm6WJ11zZOK4XbACt0/kFAgakzl5k40TRamCJj/HZpF5qum63rdY/mJ8jPaReajqcZkTGmu7UKzaoNJzI9CPjz2oRGZMi8rrJrE5pubABjHYnQFHxkEhljHk2L0KzYeCKDwDcOjchQbb1lVD40XVjgcZiLvwlNkUcmYhGbRqHpMNn+pmpcHdbfs0qHZjanmRhzEHkexOaXsBN0VYeXwBbx53MQbWxugWO4ghMNw08XETZVhM8QOXyr+U2VSRdylIW7cxy++3+//+9Rxqurkicai2r/Rl8RoFfmOcJJ62gcu5Khma3zgo30eHTG7s99NI2N0CRbqDtVufbdoTwaxqZcaKpP4q7rO7Mxo4cp+uerpFxo6LUhr4Z31+nmKH5DfCQ0ifj1vWQlNEXu7FGvN8uY7TjZHI1ONaVC02niZssSiNG6XvdspUJTeQF2/qV3q8dm5fUfTW6OQsP0TZYtXFk/c2RlQtPlzkC92BwN1m6Z0FTW8VfFdHMUj43QPKHDBuxwjWcYlzGEhhJmngg8Ql0nNLhrM53QBFfl2T3aPxvxKo9Q15QITZXNCEfRtVwiNOS4U2c/FWT//DsJzTcsLlavh6PgqUZoKKXDb7/ISGggqKPQyUZoWMppoOdYCQ0EjMBR6DRzJzSNVbpjVt6kFQgNnORU0yg07l4QX/rQzFT10eKNSLOK0LBc9YDzN6GBC0TzOULDFjZor8dboQGmExpgOqEBphOa5na9A6jy7oHnCE1wXprGZ44ahGbmJHe563a5TvZJHxryEbZ+hIZym9+jTDxCk0CljVMpaDxPaFgWAZHpS2hYEgOR6U1oklj5+DQ6CiJzTYXxExqmLu4Km4TrhOYbnTfK/drPXv+VP3tFpRfnlfzc/QGI7y0Yz2zizmHmc2XqP3OBR7pL2shx56nLGjzDoxMlZN+I1QlNslOEDRVTpDUSkdAkJDa93Aqc1sqEpsJkcI65j69MaLqxuchEaBI/g4uNMciiVGj8LuRehDaPUqHpqOtmi3TdEU+70QhNAZE23QrdrrcCoSmiy+brcp3VCE2hY7JNWM+tSFjLhabKxJxV+forX1t15UJDvQ15v56o1xT5hBuJ0BRdXFE3Ztfr6E5oCsu+SbN/fn4rO5ErTh1ZNkKGE9h7xjXXODzDiaaByO84HmX5nLymbGgs2I/HJOq4RP5sFU6Ju5UNzQpZF1ukDZ0tMKvcio2J0DQVYYPv/v+zTvmJ9lLYWFlT+/l1K3x5wrgaaqcWY/bfOuiwz5xq1o1lh7DMXk+3gmNY7oJ2vrStuED4k8ic0+Jl8KoAZP0uFM8xv+e1CA2wl9AM5q5Xk3m9pk1oVr4/sSg541b4HV+b0FSfSOZx47iuVWjuvBjmFb5jOUa70ADrtXyUWH0U9siWz8o1cmvwSN/yRLN6Yj3j013L0NyJDZ9xmhmvbWjgI06fc7QOjVMN73l3N0/r0OzgjklH5d92R938Hb7TkIX5n89i33zSEJy9RGYNj06bN7xHqV5uTU+yQhNgw4vNnjE37uu0rOtXdi6+rne71Twmr+dEE2izu8PWHeNb85tI64uPvOm7L8zRzOdeTjRBN/rujVHJ7rG8uWkITWS7N0h2EV74iswvjuff2L1Q31iw+ebszrz9IjRPsHDzMFcxCU3CBXznTvkn8xOb0CRezHfdg2NOcmi9SM+wsGOIOA933cP/mZ+f/hdSbrrqCz1qYPha6UXZfbFXiU6G8a4y1rMYnOIbIOtGMLa1pFp8EWXaENGjk3EsI49nJAao8QZ5499OzjFumRmoQbLHZsYmuo/J/etUG5s7kXmN0AxUcUPxN5F5nZ/eHsgCrM8cn+NEM4nTTS0Cc40TzSQWZh3m8jqhmcgCzc8cjuHRaRGPUrkIzFhONItYuHmYq/GcaDZwuolLZOYQmk3EJhaBmUtoNhOcvQRmDaEJQnDWE5l1hCYQsVlDYNYTmqBEZyxx2UtoghOcawQmBqFJQGxeJzCxCE0igvM9gYlJaJISnd/EJT6hKaBjdMQlF6EpqGp4xCUvoSkuc3SEpQ6haSZqeESlNqFpbld4hAUAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4McF/wLSMcmm++uVxwAAAABJRU5ErkJggg==");
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-position: center;
  -webkit-mask-size: contain;
  mask-image: url("data:image/png;base64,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");
  mask-repeat: no-repeat;
  mask-position: center;
  mask-size: contain;
}
</style>
