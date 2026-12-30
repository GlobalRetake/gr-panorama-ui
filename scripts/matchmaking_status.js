'use strict';

                                                     
                                                                    
                                    
                                                     


function MatchmakingStatus( elMatchStatus )
{
	var _m_searchTimeUpdateHandle = false;
	var _m_unavailableTimerHandle = false;
	var _m_gcWatchdogHandle = false;
	var _m_elStatusPanel = elMatchStatus;
	var _handler_MatchmakingSessionUpdate,
		_handler_GC_Hello,
		_handler_HideMainMenu,
		_handler_HidePauseMenu,
		_handler_ShowPauseMenu,
		_handler_ShowMainMenu;
	var _handler_QuickplaySearchState;
	
	var _m_showMatchingMissions = true;
	var _m_bQuickplaySearching = false;
	var _m_quickplaySearchStartTime = 0;
	var _m_quickplayStatus = 'connecting';
	var _m_bPartyQuickplayClient = false;
	var _m_partyQuickplayPhase = '';
	var _m_lastPartyConnectNonce = '';

	var _GetRootPanel = function()
	{
		var elRoot = _m_elStatusPanel;
		while ( elRoot && elRoot.GetParent() )
			elRoot = elRoot.GetParent();
		return elRoot;
	};

	var _GetRootQuickplayStatus = function()
	{
		var elRoot = _GetRootPanel();
		return elRoot ? ( elRoot.GetAttributeString( 'quickplay_whitelist_status', '' ) || 'connecting' ) : 'connecting';
	};

	var _GetRootQuickplaySearchPhase = function()
	{
		var elRoot = _GetRootPanel();
		return elRoot ? elRoot.GetAttributeString( 'quickplay_search_phase', '' ) : '';
	};
	
	var _IsConnectedToGC = function()
	{
		return typeof MyPersonaAPI !== 'undefined' && MyPersonaAPI.IsConnectedToGC && MyPersonaAPI.IsConnectedToGC();
	};
	
	var _CancelGCWatchdog = function()
	{
		if ( _m_gcWatchdogHandle !== false )
		{
			$.CancelScheduled( _m_gcWatchdogHandle );
			_m_gcWatchdogHandle = false;
		}
	};


	var _BCanShow = function()
	{
		if ( _m_elStatusPanel.GetAttributeString( 'data-type', '' ) === 'hud' )
		{
			var mode = GameStateAPI.GetGameModeInternalName( false );
			if ( mode === 'survival' )
			{
				var teamCount = Number( GameInterfaceAPI.GetSettingString( 'sv_dz_team_count' ) );
				if ( teamCount > 1 )
					return false;                                                                                  
				else
					return true;                                                                              
			}
			else
			{	                                                    
				return false;
			}
		}

		                                         
		return true;
	}

	var _Init = function()
	{
		_m_quickplayStatus = _GetRootQuickplayStatus();
		_UpdateMatchmakingStatus();
		_handler_MatchmakingSessionUpdate = $.RegisterForUnhandledEvent( "PanoramaComponent_Lobby_MatchmakingSessionUpdate", _SessionUpdate );
		
		                                                                                                                             
		_handler_GC_Hello = $.RegisterForUnhandledEvent( 'PanoramaComponent_GC_Hello', _SessionUpdate );
	
		                                                                                                                               
		_handler_HideMainMenu = $.RegisterForUnhandledEvent( "CSGOHideMainMenu", _OnHideMainMenu );
		_handler_HidePauseMenu = $.RegisterForUnhandledEvent( "CSGOHidePauseMenu", _OnHidePauseMenu );
		_handler_ShowPauseMenu = $.RegisterForUnhandledEvent( "CSGOShowPauseMenu", _OnShowMenu );
		_handler_ShowMainMenu = $.RegisterForUnhandledEvent( "CSGOShowMainMenu", _OnShowMenu );
		_handler_QuickplaySearchState = $.RegisterForUnhandledEvent( 'PlayMenu_QuickplaySearchState', _OnQuickplaySearchState );
	};

	var _Shutdown = function()
	{
		_CancelSearchTimeUpdate();
		_CancelUnavailableTimer();
		_CancelGCWatchdog();
		
		$.UnregisterForUnhandledEvent( 'PanoramaComponent_Lobby_MatchmakingSessionUpdate', _handler_MatchmakingSessionUpdate );
		$.UnregisterForUnhandledEvent( 'PanoramaComponent_GC_Hello', _handler_GC_Hello );
		$.UnregisterForUnhandledEvent( "CSGOHideMainMenu", _handler_HideMainMenu );
		$.UnregisterForUnhandledEvent( "CSGOHidePauseMenu", _handler_HidePauseMenu );
		$.UnregisterForUnhandledEvent( "CSGOShowPauseMenu", _handler_ShowPauseMenu );
		$.UnregisterForUnhandledEvent( "CSGOShowMainMenu", _handler_ShowMainMenu );
		$.UnregisterForUnhandledEvent( 'PlayMenu_QuickplaySearchState', _handler_QuickplaySearchState );
	};

	var _SyncPartyQuickplayClient = function()
	{
		if ( !LobbyAPI.IsSessionActive() || LobbyAPI.BIsHost() )
		{
			if ( _m_bPartyQuickplayClient )
			{
				_m_bPartyQuickplayClient = false;
				_m_partyQuickplayPhase = '';
				_m_bQuickplaySearching = false;
				_m_quickplaySearchStartTime = 0;
			}
			return;
		}

		var settings = LobbyAPI.GetSessionSettings();
		var key = ( settings && settings.options && typeof settings.options.challengekey === 'string' )
			? settings.options.challengekey
			: '';

		if ( !key.startsWith( 'QP' ) )
		{
			if ( _m_bPartyQuickplayClient )
			{
				_m_bPartyQuickplayClient = false;
				_m_partyQuickplayPhase = '';
				_m_bQuickplaySearching = false;
				_m_quickplaySearchStartTime = 0;
				UiToolkitAPI.CloseAllVisiblePopups();
			}
			return;
		}

		var parts = key.split( ':' );
		var type = parts[ 0 ];

		if ( type === 'QPS' && parts.length === 2 )
		{
			_m_bPartyQuickplayClient = true;
			_m_partyQuickplayPhase = '';
			_m_bQuickplaySearching = true;
			_m_quickplaySearchStartTime = Number( parts[ 1 ] ) || Date.now();
			return;
		}

		if ( type === 'QPC' && parts.length === 5 )
		{
			var mapName = parts[ 1 ].replace( /[^a-z0-9_\-.]/g, '' );
			var gameMode = parts[ 2 ].replace( /[^a-z0-9_]/g, '' );
			var marker = ( parts[ 3 ] === '+' ) ? '+' : '';
			var confirmTs = Number( parts[ 4 ] );

			if ( !confirmTs || Math.abs( Date.now() - confirmTs ) > 20000 )
				return;

			_m_bPartyQuickplayClient = true;
			_m_bQuickplaySearching = true;
			if ( !_m_quickplaySearchStartTime )
				_m_quickplaySearchStartTime = confirmTs;

			if ( _m_partyQuickplayPhase !== key )
			{
				_m_partyQuickplayPhase = key;
				if ( mapName )
				{
					try
					{
						UiToolkitAPI.ShowGlobalCustomLayoutPopupParameters(
							'',
							'file://{resources}/layout/popups/popup_accept_match.xml',
							'map_and_isreconnect=!' + marker + mapName + ',false,' + gameMode
						);
					}
					catch ( e ) {}
				}
			}
			return;
		}

		if ( type === 'QPJ' && parts.length === 4 )
		{
			var addr = parts[ 1 ] + ':' + parts[ 2 ];
			var joinTs = Number( parts[ 3 ] );

			if ( !joinTs || Math.abs( Date.now() - joinTs ) > 20000 || key === _m_lastPartyConnectNonce )
				return;

			if ( !/^(?:\d{1,3}\.){3}\d{1,3}:\d{1,5}$/.test( addr ) )
				return;

			_m_lastPartyConnectNonce = key;
			_m_bPartyQuickplayClient = false;
			_m_partyQuickplayPhase = '';
			_m_bQuickplaySearching = false;
			_m_quickplaySearchStartTime = 0;

			UiToolkitAPI.CloseAllVisiblePopups();
			GameInterfaceAPI.ConsoleCommand( 'disconnect' );
			GameInterfaceAPI.ConsoleCommand( 'connect ' + addr );
		}
	};

	var _SessionUpdate = function()
	{
		if ( !_m_elStatusPanel || !_m_elStatusPanel.IsValid() )
			return;

		_SyncPartyQuickplayClient();

		var newStatus = _GetRootQuickplayStatus();
		if ( _m_quickplayStatus !== newStatus )
			_m_quickplayStatus = newStatus;

		_UpdateMatchmakingStatus();
	};

	var _ShowSearchingContainer = function( token, showWarning, showTimer )
 	{
		_CancelSearchTimeUpdate();
		_CancelUnavailableTimer();

		_m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusWait' ).AddClass( 'hidden' );
		_m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusWarning' ).AddClass( 'hidden' );

		var elStatusSearching = _m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusSearching' );
		elStatusSearching.RemoveClass( 'hidden' );
		elStatusSearching.FindChildInLayoutFile( 'MatchStatusFailIcon' ).SetHasClass( 'hidden', !showWarning );
		elStatusSearching.FindChildInLayoutFile( 'MatchStatusTime' ).SetHasClass( 'hidden', !showTimer );
		elStatusSearching.FindChildInLayoutFile( 'MatchStatusSearchingLabel' ).text = $.Localize( token );

		if ( showTimer )
			_UpdateSearchTime();
	};

	var _UpdateMatchmakingStatus = function()
	{
		if ( !_BCanShow() )
		{
			_CancelSearchTimeUpdate();
			_CancelUnavailableTimer();
			_CancelGCWatchdog();
			_m_elStatusPanel.SetHasClass( 'hidden', true );
			return;
		}

		if ( _m_bQuickplaySearching )
		{
			_m_elStatusPanel.SetHasClass( 'hidden', false );
			_CancelGCWatchdog();
			_m_gcWatchdogHandle = $.Schedule( 1.0, function()
			{
				_m_gcWatchdogHandle = false;
				if ( _m_elStatusPanel && _m_elStatusPanel.IsValid() && _m_bQuickplaySearching )
					_UpdateMatchmakingStatus();
			} );

			if ( !_IsConnectedToGC() || ( !_m_bPartyQuickplayClient && _m_quickplayStatus !== 'ready' ) )
			{
				var elapsedMs = Date.now() - _m_quickplaySearchStartTime;
				var isUnavailable = ( elapsedMs >= 11000 );

				_ShowSearchingContainer(
					isUnavailable ? '#SFUI_QMM_State_find_unavailable' : '#SFUI_QMM_State_find_registering',
					isUnavailable,
					!isUnavailable
				);

				if ( !isUnavailable )
				{
					var remainingSec = Math.max( 0.1, ( 11000 - elapsedMs ) / 1000 );
					_m_unavailableTimerHandle = $.Schedule( remainingSec, function()
					{
						_m_unavailableTimerHandle = false;
						if ( _m_elStatusPanel && _m_elStatusPanel.IsValid() )
							_UpdateMatchmakingStatus();
					} );
				}
				return;
			}

			var isConfirming = ( _GetRootQuickplaySearchPhase() === 'confirming' ) || _m_partyQuickplayPhase.startsWith( 'QPC:' );
			_ShowSearchingContainer(
				isConfirming ? '#SFUI_QMM_State_find_connect' : '#SFUI_QMM_State_find_searching',
				false,
				true
			);
			return;
		}
		_CancelGCWatchdog();
		var settings = LobbyAPI.IsSessionActive() ? LobbyAPI.GetSessionSettings() : null;
		var searching = _IsSeaching();
		_m_elStatusPanel.SetHasClass( 'hidden', !settings || ( !searching && _IsHost() ) );
		_UpdateStatusPanel( settings && settings.game ? settings.game : null );
	};

	var _OnQuickplaySearchState = function( isSearching )
	{
		_m_bQuickplaySearching = isSearching;
		var root = _GetRootPanel();
		_m_quickplaySearchStartTime = isSearching ? ( Number( root.GetAttributeString( 'quickplay_search_start_time', '0' ) ) || Date.now() ) : 0;
		_UpdateMatchmakingStatus();
	};

	var _UpdateStatusPanel = function( lobbySettings )
	{
		_CancelSearchTimeUpdate();
		_CancelUnavailableTimer();

		_UpdateSearchWaitPanel( lobbySettings );
		_SearchPanelSearching( lobbySettings );
		_ShowMatchmakingWarnings( lobbySettings );
		_CheckForMatchingMissions( lobbySettings );
	};

	var _UpdateSearchWaitPanel = function( lobbySettings )
	{
		var elStatusWait = _m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusWait' );

		if ( !lobbySettings || _IsHost() || _IsSeaching() )
		{
			elStatusWait.AddClass( 'hidden' );
			return;
		}

		elStatusWait.RemoveClass( 'hidden' );
		elStatusWait.FindChildInLayoutFile( 'MatchStatusWaitLabel' ).text = $.Localize( "#party_waiting_lobby_leader" );
	};

	var _SearchPanelSearching = function( lobbySettings )
	{
		var elStatusSearching = _m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusSearching' );

		if ( !lobbySettings || !_IsSeaching() )
		{
			elStatusSearching.AddClass( 'hidden' );
			_m_showMatchingMissions = true;
			_CancelSearchTimeUpdate();
			return;
		}

		elStatusSearching.RemoveClass( 'hidden' );
		var unavailableMatch = _GetSearchStatus().indexOf( 'unavailable' ) !== -1 ? true : false;

		var elWarningIcon = elStatusSearching.FindChildInLayoutFile( 'MatchStatusFailIcon' );
		elWarningIcon.SetHasClass( 'hidden', !unavailableMatch );

		var elSearchTime = elStatusSearching.FindChildInLayoutFile( 'MatchStatusTime' );
		elSearchTime.SetHasClass( 'hidden', unavailableMatch );

		var elLabel= elStatusSearching.FindChildInLayoutFile( 'MatchStatusSearchingLabel' );
		elLabel.text = $.Localize( _GetSearchStatus() );

		if ( unavailableMatch )
			return;
		
		_UpdateSearchTime();
	};

	var _ShowMatchmakingWarnings = function( lobbySettings )
	{
		var elStatusWarnings = _m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusWarning' );

		if ( !lobbySettings || !_IsSeaching() )
		{
			elStatusWarnings.AddClass( 'hidden' );
			return;
		}
		
		                  
		elStatusWarnings.RemoveClass( 'hidden' );
		var serverWarning = NewsAPI.GetCurrentActiveAlertForUser();
		var isWarning = serverWarning !== '' && serverWarning !== undefined ? true : false;

		elStatusWarnings.SetHasClass( 'hidden', !isWarning );
		if( isWarning )
			elStatusWarnings.FindChild( 'MatchStatusWarningLabel' ).text = $.Localize( serverWarning );
	};

	var _CheckForMatchingMissions = function( lobbySettings )
	{
		var nSeasonAccess = GameTypesAPI.GetActiveSeasionIndexValue();
		if ( nSeasonAccess < 0 || nSeasonAccess === null )
		{
			return;
		}
		
		if ( _IsSeaching() && lobbySettings && lobbySettings.mapgroupname && _m_showMatchingMissions )
		{
			OperationUtil.MissionsThatMatchYourMatchMakingSettings( lobbySettings.mode, lobbySettings.mapgroupname.split( ',' ), nSeasonAccess );
			_m_showMatchingMissions = false;
		}
	};

	                                                                                                    
	                          
	                                                                                                    
	var _IsHost = function()
	{
		return LobbyAPI.BIsHost();
	};

	var _GetSearchStatus = function()
	{
		return LobbyAPI.GetMatchmakingStatusString();
	};

	var _IsSeaching = function()
	{
		var StatusString = _GetSearchStatus();
		return StatusString !== '' && StatusString !== null && StatusString !== undefined;
	};

	                                                                                                  
	var _UpdateSearchTime = function()
	{
		_CancelSearchTimeUpdate();
		var seconds = _m_bQuickplaySearching
			? Math.floor( ( Date.now() - _m_quickplaySearchStartTime ) / 1000 )
			: LobbyAPI.GetTimeSpentMatchmaking();

		var elSearchTime = _m_elStatusPanel.FindChildInLayoutFile( 'MatchStatusTime' );
		elSearchTime.text = FormatText.SecondsToDDHHMMSSWithSymbolSeperator( seconds );

		_m_searchTimeUpdateHandle = $.Schedule( 1.0, _UpdateSearchTime );
	};

	var _CancelUnavailableTimer = function()
	{
		if ( _m_unavailableTimerHandle !== false )
		{
			$.CancelScheduled( _m_unavailableTimerHandle );
			_m_unavailableTimerHandle = false;
		}
	};

	var _CancelSearchTimeUpdate = function()
	{
		if ( _m_searchTimeUpdateHandle !== false )
		{
			$.CancelScheduled( _m_searchTimeUpdateHandle );
			_m_searchTimeUpdateHandle = false;
		}
	};

	var _OnHideMainMenu = function()
	{
		_CancelSearchTimeUpdate();
	};

	var _OnHidePauseMenu = function()
	{
		_CancelSearchTimeUpdate();
	};

	var _OnShowMenu = function()
	{
		_UpdateMatchmakingStatus();
	};

	return {
		Init: _Init,
		Shutdown: _Shutdown
	};
}

( function()
{
	var elMatchStatus = $.GetContextPanel();
	elMatchStatus.matchStatus = new MatchmakingStatus( elMatchStatus );
	elMatchStatus.matchStatus.Init();
})();
