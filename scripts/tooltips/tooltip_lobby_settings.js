"use strict";

var TooltipLobby = ( function ()
{
	var m_GameSettings = {};
	var m_GameOptions = {};
	var m_RefreshStatsScheduleHandle = false;
	var m_bQuickplaySearching = false;
	var m_bQuickplayStatsAvailable = false;
	var m_quickplayPlayersOnline = 0;
	var m_quickplayServersOnline = 0;

	
	
	var _GetRootPanel = function ()
	{
		var elRoot = $.GetContextPanel();
		while ( elRoot && elRoot.GetParent() )
			elRoot = elRoot.GetParent();
		return elRoot;
	};

	var _IsConnectedToGC = function ()
	{
		return typeof MyPersonaAPI !== 'undefined' && MyPersonaAPI.IsConnectedToGC && MyPersonaAPI.IsConnectedToGC();
	};

	var _GetQuickplayStatus = function ()
	{
		var elRoot = _GetRootPanel();
		return elRoot ? ( elRoot.GetAttributeString( 'quickplay_whitelist_status', '' ) || 'connecting' ) : 'connecting';
	};

	var _GetQuickplaySearchPhase = function ()
	{
		var elRoot = _GetRootPanel();
		return elRoot ? elRoot.GetAttributeString( 'quickplay_search_phase', '' ) : '';
	};
	
	var _GetQuickplaySearchStartTime = function ()
	{
		var elRoot = _GetRootPanel();
		return elRoot ? ( parseInt( elRoot.GetAttributeString( 'quickplay_search_start_time', '0' ), 10 ) || 0 ) : 0;
	};
	
	var _SetLobbySettingsSectionsVisible = function ( visible )
	{
		var elContext = $.GetContextPanel();
		elContext.FindChildInLayoutFile( 'LobbyTooltipMatchSettings' ).SetHasClass( 'hidden', !visible );
		elContext.FindChildInLayoutFile( 'LobbyTooltipGameModeSection' ).SetHasClass( 'hidden', !visible );
		elContext.FindChildInLayoutFile( 'LobbyTooltipMapsList' ).SetHasClass( 'hidden', !visible );
	};

	var _Init = function ()
	{
		if ( LobbyAPI.IsSessionActive() ) {
			_CancelStatsRefresh();
			_SetLobbySettingsSectionsVisible( true );
			_GetLobbySettings();
			_Permissions();
			_SetMode();
			_SetMaps();
			_GetLobbyStatistics();
			_SetDirectChallengeSettings();
		}
		else if ( m_bQuickplaySearching ) {
			_CancelStatsRefresh();
			_SetLobbySettingsSectionsVisible( false );
			_GetLobbyStatistics();
		}
		else {
			_CancelStatsRefresh();
			UiToolkitAPI.HideCustomLayoutTooltip('LobbySettingsTooltip');
		}
	}

	var _OnTooltipLoaded = function ()
	{
		var elContext = $.GetContextPanel();
		m_bQuickplaySearching = elContext.GetAttributeString( 'quickplay', '0' ) === '1';
		m_bQuickplayStatsAvailable = elContext.GetAttributeString( 'quickplay_stats', '0' ) === '1';
		m_quickplayPlayersOnline = parseInt( elContext.GetAttributeString( 'quickplay_playersonline', '0' ), 10 ) || 0;
		m_quickplayServersOnline = parseInt( elContext.GetAttributeString( 'quickplay_serversonline', '0' ), 10 ) || 0;
		_Init();
	};

	var _OnQuickplaySearchState = function ( isSearching )
	{
		m_bQuickplaySearching = isSearching;
		if ( isSearching )
			m_bQuickplayStatsAvailable = false;
		_Init();
	};

	var _OnQuickplayStatistics = function ( playersOnline, serversOnline )
	{
		m_bQuickplayStatsAvailable = true;
		m_quickplayPlayersOnline = playersOnline;
		m_quickplayServersOnline = serversOnline;
		if ( m_bQuickplaySearching )
		{
			_CancelStatsRefresh();
			_GetLobbyStatistics();
		}
	};
	
	var _CancelStatsRefresh = function () {
		if( m_RefreshStatsScheduleHandle !== false ) {
			$.CancelScheduled( m_RefreshStatsScheduleHandle );
			m_RefreshStatsScheduleHandle = false;
		}
	}

	var _GetLobbyStatistics = function ()
	{
		m_RefreshStatsScheduleHandle = $.Schedule( 1, _GetLobbyStatistics );
		
		var searchingStatus = LobbyAPI.GetMatchmakingStatusString();
		var elMatchStats = $.GetContextPanel().FindChildInLayoutFile( 'LobbyTooltipStats' );
		elMatchStats.SetHasClass( 'tooltip-player-xp__section-matchmaking--quickplay', m_bQuickplaySearching );
		var isSearching = m_bQuickplaySearching || ( searchingStatus !== '' && searchingStatus !== undefined && searchingStatus !== null );

		if( !isSearching )
		{
			elMatchStats.AddClass( 'hidden' );
			return;
		}

		var matchmakeingStats;
		var titleToken = searchingStatus;
		if ( m_bQuickplaySearching )
		{
			var offlineOrMissing = !_IsConnectedToGC() || _GetQuickplayStatus() !== 'ready';
			matchmakeingStats = {
				playersOnline: ( !offlineOrMissing && m_bQuickplayStatsAvailable ) ? m_quickplayPlayersOnline : 0,
				serversOnline: ( !offlineOrMissing && m_bQuickplayStatsAvailable ) ? m_quickplayServersOnline : 0
			};

			if ( offlineOrMissing )
			{
				var startTime = _GetQuickplaySearchStartTime();
				var isUnavailable = startTime > 0 && ( Date.now() - startTime >= 11000 );
				titleToken = isUnavailable ? '#SFUI_QMM_State_find_unavailable' : '#SFUI_QMM_State_find_registering';
			}
			else if ( _GetQuickplaySearchPhase() === 'confirming' )
				titleToken = '#SFUI_QMM_State_find_connect';
			else
				titleToken = '#SFUI_QMM_State_find_searching';
		}
		else
		{
			matchmakeingStats = LobbyAPI.GetMatchmakingStatistics();
		}

		if ( !matchmakeingStats )
		{
			elMatchStats.AddClass( 'hidden' );
			return;
		}

		elMatchStats.RemoveClass( 'hidden' );
		var elMatchStatsLabel = elMatchStats.FindChildInLayoutFile('LobbyTooltipStatsTitle');
		elMatchStatsLabel.text = $.Localize( titleToken );

		var elStats = elMatchStats.FindChildInLayoutFile('LobbyTooltipStatsList');
		elStats.RemoveAndDeleteChildren();

		  
			                        
			                      
			                
			               
			                  
			                  
			               
			                  
		  
		
		var MakeStatsRow = function ( statType, iconName )
		{
			var p = $.CreatePanel( 'Panel', elStats, '' );
			p.BLoadLayoutSnippet("SettingsEntry");

			if( statType === 'avgSearchTimeSeconds' )
			{
				var time = FormatText.SecondsToDDHHMMSSWithSymbolSeperator( matchmakeingStats[ statType ] );
				p.SetDialogVariable( 'stat', time );
			}
			else
				p.SetDialogVariableInt( 'stat', matchmakeingStats[ statType ]);

			p.FindChildInLayoutFile('SettingText').text = $.Localize( 'matchmaking_stat_' + statType, p );
			p.FindChildInLayoutFile('SettingImage').SetImage( 'file://{images}/icons/ui/'+iconName+'.svg' );
			p.FindChildInLayoutFile('SettingImage').AddClass( 'tint' );
		}

		if ( !m_bQuickplaySearching )
			MakeStatsRow( 'avgSearchTimeSeconds', 'clock');
		MakeStatsRow( 'playersOnline', 'lobby' );
		if ( !m_bQuickplaySearching )
			MakeStatsRow( 'playersSearching', 'find');
		MakeStatsRow( 'serversOnline', 'servers');
	}

	var _GetLobbySettings = function ()
	{
		var gss = LobbyAPI.GetSessionSettings();
		m_GameSettings = gss.game;
		m_GameOptions = gss.options;
	}

	function _SetDirectChallengeSettings ()
	{
		var elDirectChallengeText = $.GetContextPanel().FindChildInLayoutFile( 'LobbyDirectChallenge' );

		var gss = LobbyAPI.GetSessionSettings();
		var bPrivate = gss.options.hasOwnProperty( 'challengekey' ) && gss.options.challengekey != '';

		elDirectChallengeText.text = bPrivate ? $.Localize( '#DirectChallenge_lobbysettings_on' ) : $.Localize( '#DirectChallenge_lobbysettings_off' );
		var elContainer = $.GetContextPanel().FindChildInLayoutFile( 'LobbyTooltipDirectChallengeContainer' );

		elContainer.visible = bPrivate;


	}



	var _SetRankedStatus = function( isLocalPlayerPrime )
	{
		var elRankedText = $.GetContextPanel().FindChildInLayoutFile( 'LobbyTooltipRanked' );
		
		if ( !isLocalPlayerPrime || !SessionUtil.DoesGameModeHavePrimeQueue( m_GameSettings.mode ) )
		{
			elRankedText.GetParent().visible = false;
			return
		}

		elRankedText.GetParent().visible = true;
		var isRanked = m_GameSettings.prime === 1 && SessionUtil.AreLobbyPlayersPrime()
		elRankedText.text = isRanked ? $.Localize( "#prime_ranked" ) : $.Localize( "#prime_unranked" );
	}

	var _Permissions = function ()
	{
		var systemSettings = LobbyAPI.GetSessionSettings().system;

		if ( !systemSettings )
			return;
		
		var systemAccess = systemSettings.access;
		var displayText = '';

		if( systemAccess === 'public')
		{
			displayText = '#permissions_' + systemAccess;
		}
		else
		{
			displayText = '#permissions_' + systemAccess;
		}

		$.GetContextPanel().FindChildInLayoutFile( 'LobbyTooltipPermissions' ).text = $.Localize( displayText );
	}

	var _SetMode = function ()
	{
		var elGameModeTitle = $.GetContextPanel().FindChildInLayoutFile( 'LobbyTooltipGameMode');
		elGameModeTitle.FindChild( 'SettingText' ).text =  $.Localize('SFUI_GameMode' + m_GameSettings.mode );
		elGameModeTitle.FindChild( 'SettingImage' ).SetImage( 'file://{images}/icons/ui/' + m_GameSettings.mode + '.svg' );

		elGameModeTitle.FindChild( 'SettingImage' ).SetHasClass('tint', m_GameSettings.mode !== "competitive" );
	}
	

	var _SetMaps = function ()
	{
		if( !m_GameSettings.mapgroupname )
			return;
		
		var mapsList = m_GameSettings.mapgroupname.split(',');
		                                                                                   
		                                                 
		    
		   	                                  
		    

		var elMapsSection = $.GetContextPanel().FindChildInLayoutFile( 'LobbyTooltipMapsList' );

		elMapsSection.RemoveAndDeleteChildren();

		$.CreatePanel( 'Label', elMapsSection, 'LobbyMapsListTitle', { 
			class:'tooltip-player-xp__title--small',
			text:'#party_tooltip_maps'
		} );

		mapsList.forEach(function(element) {
			var p = $.CreatePanel( 'Panel', elMapsSection, element );
			p.BLoadLayoutSnippet("SettingsEntry");

			                                            
			var strMapText = $.Localize(GameTypesAPI.GetMapGroupAttribute(element, 'nameID'));
			if ( element === 'mg_lobby_mapveto' && m_GameOptions && m_GameOptions.challengekey )
			{
				strMapText = $.Localize( "#SFUI_Lobby_LeaderMatchmaking_Type_PremierPrivateQueue" );
			}

			p.FindChildInLayoutFile('SettingText').text = strMapText;

			var maps = GameTypesAPI.GetMapGroupAttributeSubKeys( element, 'maps' ).split(',');
			p.FindChildInLayoutFile('SettingImage').SetImage( 'file://{images}/map_icons/map_icon_'+ maps[0] + '.svg' );
		});
	}

	var _OnHideMainMenu = function () {
		_CancelStatsRefresh();
	}

	var _OnHidePauseMenu = function () {
		_CancelStatsRefresh();
	}

	return{
		Init	: _Init,
		OnTooltipLoaded : _OnTooltipLoaded,
		OnQuickplaySearchState : _OnQuickplaySearchState,
		OnQuickplayStatistics : _OnQuickplayStatistics,
		CancelStatsRefresh : _CancelStatsRefresh,
		OnHideMainMenu	   : _OnHideMainMenu,
		OnHidePauseMenu	   : _OnHidePauseMenu
};

})();

(function()
{
	$.RegisterForUnhandledEvent( "PanoramaComponent_Lobby_MatchmakingSessionUpdate", TooltipLobby.Init );
	$.RegisterForUnhandledEvent( "PanoramaComponent_GC_Hello", TooltipLobby.Init );
	$.RegisterForUnhandledEvent( "CSGOHideMainMenu", TooltipLobby.OnHideMainMenu );
	$.RegisterForUnhandledEvent( "CSGOHidePauseMenu", TooltipLobby.OnHidePauseMenu );
	$.RegisterForUnhandledEvent( 'PlayMenu_QuickplaySearchState', TooltipLobby.OnQuickplaySearchState );
	$.RegisterForUnhandledEvent( 'PlayMenu_QuickplayStatistics', TooltipLobby.OnQuickplayStatistics );
})();